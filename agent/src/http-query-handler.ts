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
    if (this.state.isProcessing) {
      throw new Error("Already processing a query");
    }

    const startTime = Date.now();
    let numTurns = 0;

    // Create callback sender for this request
    const sender = new CallbackSender({
      callbackUrl: request.callbackUrl,
      authToken: request.authToken,
      chatId: this.config.conversationId,
    });

    // Initialize SDK client if needed
    if (!this.sdkClient || request.sessionId !== this.state.sessionId) {
      this.sdkClient = new SDKClient({
        config: {
          workspaceDir: this.config.workspaceDir,
          notebooksDir: this.config.notebooksDir,
          dataDir: this.config.dataDir,
          allowedTools: this.config.allowedTools,
          model: this.config.model,
        },
        sessionId: request.sessionId,
      });
      this.state.sessionId = request.sessionId ?? null;
    }

    this.state.isProcessing = true;
    this.state.currentMessageId = request.messageId;
    this.translator.reset();

    console.log(`[HttpHandler] Processing query: messageId=${request.messageId}`);

    try {
      for await (const sdkMessage of this.sdkClient.executeQuery(request.content)) {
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

          // Send event to Convex via callback
          switch (event.type) {
            case "text":
              sender.sendStream(request.messageId, {
                type: "text",
                content: event.content,
              });
              break;

            case "thinking":
              sender.sendStream(request.messageId, {
                type: "thinking",
                content: event.content,
              });
              break;

            case "tool_start":
              sender.sendStream(request.messageId, {
                type: "tool_start",
                toolUseId: event.tool_use_id,
                toolName: event.tool,
                toolInput: event.input,
              });
              break;

            case "tool_result":
              sender.sendStream(request.messageId, {
                type: "tool_result",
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
      sender.sendComplete(
        request.messageId,
        this.state.sessionId ?? "",
        numTurns,
        durationMs
      );

      // Wait for all callbacks to complete
      await sender.flush();

      console.log(`[HttpHandler] Query complete: durationMs=${durationMs}, turns=${numTurns}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error(`[HttpHandler] Query failed:`, error);
      sender.sendError(request.messageId, errorMessage, true);
      await sender.flush();
    } finally {
      this.state.isProcessing = false;
      this.state.currentMessageId = null;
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
