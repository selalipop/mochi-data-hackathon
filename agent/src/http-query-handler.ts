/**
 * HTTP Query Handler
 *
 * Handles queries received via HTTP POST and streams results
 * back to Convex via HTTP callbacks.
 */

import type { Config } from "./config.ts";
import type { HttpQueryRequest } from "./types.ts";
import { SDKClient } from "./sdk-client.ts";
import { EventTranslator } from "./event-translator.ts";
import { NotebookDetector } from "./notebook-detector.ts";
import { CallbackSender } from "./callback-sender.ts";
import { setDashboardCallbackContextGetter } from "./dashboard-tool.ts";
import { setArtifactCallbackContextGetter } from "./artifact-tool.ts";

interface HttpQueryState {
  isProcessing: boolean;
  currentMessageId: string | null;
  sessionId: string | null;
}

export class HttpQueryHandler {
  private config: Config;
  private sdkClient: SDKClient | null = null;
  private translator: EventTranslator;
  private notebookDetector: NotebookDetector;
  private state: HttpQueryState;

  constructor(config: Config) {
    this.config = config;
    this.translator = new EventTranslator();
    this.notebookDetector = new NotebookDetector({
      notebooksDir: config.notebooksDir,
    });
    this.state = {
      isProcessing: false,
      currentMessageId: null,
      sessionId: null,
    };
  }

  /**
   * Handle an HTTP query request.
   * Returns immediately with 202 Accepted, processes async.
   */
  async handleQuery(request: HttpQueryRequest): Promise<void> {
    console.log(`[HttpHandler] handleQuery START`);
    console.log(`[HttpHandler] messageId=${request.messageId}`);
    console.log(`[HttpHandler] callbackUrl=${request.callbackUrl}`);
    console.log(`[HttpHandler] contentLength=${request.content.length}`);
    console.log(`[HttpHandler] sessionId=${request.sessionId ?? "none"}`);

    if (this.state.isProcessing) {
      console.error(`[HttpHandler] REJECTED: Already processing a query`);
      throw new Error("Already processing a query");
    }

    const startTime = Date.now();
    let numTurns = 0;

    // Create callback sender for this request
    console.log(`[HttpHandler] Creating CallbackSender...`);
    const sender = new CallbackSender({
      callbackUrl: request.callbackUrl,
      authToken: request.authToken,
      chatId: this.config.conversationId,
    });

    // Initialize SDK client if needed
    if (!this.sdkClient || request.sessionId !== this.state.sessionId) {
      console.log(`[HttpHandler] Creating new SDKClient (sessionId changed or first query)`);
      this.sdkClient = new SDKClient({
        config: {
          workspaceDir: this.config.workspaceDir,
          notebooksDir: this.config.notebooksDir,
          dashboardsDir: this.config.dashboardsDir,
          dataDir: this.config.dataDir,
          allowedTools: this.config.allowedTools,
          model: this.config.model,
        },
        fullConfig: this.config,
        sessionId: request.sessionId,
      });
      this.state.sessionId = request.sessionId ?? null;
    } else {
      console.log(`[HttpHandler] Reusing existing SDKClient`);
    }

    // Set C1 callback context for streaming updates
    this.sdkClient.setC1CallbackContext({
      sender,
      messageId: request.messageId,
    });

    // Set dashboard callback context getter for tool notifications
    setDashboardCallbackContextGetter(() => ({
      sender,
      messageId: request.messageId,
    }));

    // Set artifact callback context getter for file artifact tool
    setArtifactCallbackContextGetter(() => ({
      sender,
      messageId: request.messageId,
    }));

    this.state.isProcessing = true;
    this.state.currentMessageId = request.messageId;
    this.translator.reset();

    console.log(`[HttpHandler] Starting SDK query execution...`);
    console.log(`[HttpHandler] Content being sent to SDK:`, request.content.substring(0, 500));

    try {
      console.log(`[HttpHandler] Entering for-await loop over sdkClient.executeQuery()...`);
      let sdkMessageCount = 0;
      for await (const sdkMessage of this.sdkClient.executeQuery(request.content)) {
        sdkMessageCount++;
        console.log(`[HttpHandler] SDK message #${sdkMessageCount}:`, JSON.stringify(sdkMessage));
        // Update session ID if we learn it
        const sessionId = this.sdkClient.getSessionId();
        if (sessionId && !this.state.sessionId) {
          this.state.sessionId = sessionId;
          console.log(`[HttpHandler] Session ID set: ${sessionId}`);
        }

        // Translate and send events via callbacks
        for (const event of this.translator.translate(
          sdkMessage,
          request.messageId,
          this.state.sessionId
        )) {
          // Check for notebook creation on tool_start events
          if (event.type === "tool_start") {
            this.notebookDetector.checkForNotebook(event);
          }

          // Send event to backend via callback (block-aware format)
          switch (event.type) {
            case "text":
              sender.sendStream(request.messageId, {
                blockIndex: event.block_index,
                blockType: "text",
                seq: event.seq,
                fullText: event.content,
              });
              break;

            case "thinking":
              sender.sendStream(request.messageId, {
                blockIndex: event.block_index,
                blockType: "thinking",
                seq: event.seq,
                fullText: event.content,
              });
              break;

            case "tool_start":
              sender.sendStream(request.messageId, {
                blockIndex: event.block_index,
                blockType: "tool_use",
                seq: event.seq,
                toolUseId: event.tool_use_id,
                toolName: event.tool,
                toolInput: event.input,
              });
              break;

            case "tool_result":
              sender.sendStream(request.messageId, {
                blockIndex: event.block_index,
                blockType: "tool_result",
                seq: event.seq,
                toolUseId: event.tool_use_id,
                toolOutput: event.output,
                isError: event.is_error,
              });
              break;

            case "turn_complete":
              numTurns = event.num_turns;
              break;
          }
        }
      }

      // Send turn complete
      const durationMs = Date.now() - startTime;
      console.log(`[HttpHandler] Query execution finished, sending complete callback...`);
      sender.sendComplete(
        request.messageId,
        this.state.sessionId ?? "",
        numTurns,
        durationMs
      );

      // Wait for all callbacks to complete
      console.log(`[HttpHandler] Flushing pending callbacks...`);
      await sender.flush();

      console.log(`[HttpHandler] Query SUCCESS: messageId=${request.messageId} durationMs=${durationMs} turns=${numTurns}`);
    } catch (error) {
      const durationMs = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error(`[HttpHandler] Query FAILED: messageId=${request.messageId} durationMs=${durationMs}`);
      console.error(`[HttpHandler] Error type:`, error?.constructor?.name);
      console.error(`[HttpHandler] Error message:`, errorMessage);
      if (error instanceof Error && error.stack) {
        console.error(`[HttpHandler] Stack trace:`, error.stack);
      }
      sender.sendError(request.messageId, errorMessage, true);
      console.log(`[HttpHandler] Flushing error callback...`);
      await sender.flush();
    } finally {
      // Clear callback contexts
      this.sdkClient?.clearC1CallbackContext();
      setDashboardCallbackContextGetter(() => null);
      setArtifactCallbackContextGetter(() => null);
      this.state.isProcessing = false;
      this.state.currentMessageId = null;
      console.log(`[HttpHandler] handleQuery END`);
    }
  }

  /**
   * Check if currently processing a query.
   */
  isProcessing(): boolean {
    return this.state.isProcessing;
  }

  /**
   * Interrupt current query if any.
   */
  async interrupt(): Promise<void> {
    if (this.sdkClient && this.state.isProcessing) {
      await this.sdkClient.interrupt();
    }
  }

  /**
   * Get current session ID.
   */
  getSessionId(): string | null {
    return this.state.sessionId;
  }
}
