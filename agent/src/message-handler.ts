/**
 * Message Handler
 *
 * Routes incoming WebSocket commands and coordinates responses.
 * Manages the SDK client, event translator, and feature modules.
 */

import type { ServerWebSocket } from "bun";
import type {
  InboundCommand,
  OutboundEvent,
  SessionState,
  ErrorEvent,
  WebSocketData,
  ConnectCommand,
  QueryCommand,
  SnapshotCommand,
} from "./types.ts";
import { SDKClient } from "./sdk-client.ts";
import { EventTranslator } from "./event-translator.ts";
import { NotebookDetector } from "./notebook-detector.ts";
import { SnapshotCreator } from "./snapshot.ts";
import type { Config } from "./config.ts";

export class MessageHandler {
  private config: Config;
  private sdkClient: SDKClient | null = null;
  private translator: EventTranslator;
  private notebookDetector: NotebookDetector;
  private snapshotCreator: SnapshotCreator;
  private state: SessionState;

  constructor(config: Config) {
    this.config = config;
    this.translator = new EventTranslator();
    this.notebookDetector = new NotebookDetector({
      notebooksDir: config.notebooksDir,
    });
    this.snapshotCreator = new SnapshotCreator({
      claudeDir: `${process.env.HOME}/.claude`,
      notebooksDir: config.notebooksDir,
      dataDir: config.dataDir,
    });
    this.state = {
      sessionId: null,
      conversationId: config.conversationId,
      isProcessing: false,
      currentMessageId: null,
    };
  }

  /**
   * Handle an incoming WebSocket message.
   */
  async handleMessage(
    ws: ServerWebSocket<WebSocketData>,
    rawMessage: string | Buffer
  ): Promise<void> {
    const messageStr =
      typeof rawMessage === "string" ? rawMessage : rawMessage.toString();

    let command: InboundCommand;
    try {
      command = JSON.parse(messageStr) as InboundCommand;
    } catch {
      this.sendError(ws, "INVALID_COMMAND", "Invalid JSON", true);
      return;
    }

    // Validate command has a type
    if (!command || typeof command.type !== "string") {
      this.sendError(ws, "INVALID_COMMAND", "Missing command type", true);
      return;
    }

    try {
      switch (command.type) {
        case "connect":
          await this.handleConnect(ws, command as ConnectCommand);
          break;
        case "query":
          await this.handleQuery(ws, command as QueryCommand);
          break;
        case "interrupt":
          await this.handleInterrupt(ws);
          break;
        case "snapshot":
          await this.handleSnapshot(ws, command as SnapshotCommand);
          break;
        default:
          this.sendError(
            ws,
            "INVALID_COMMAND",
            `Unknown command type: ${(command as { type: string }).type}`,
            false
          );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(`[Handler] Error handling command:`, error);
      this.sendError(
        ws,
        "SDK_ERROR",
        message,
        false,
        this.state.currentMessageId ?? undefined
      );
    }
  }

  /**
   * Handle connect command - initialize SDK client.
   */
  private async handleConnect(
    ws: ServerWebSocket<WebSocketData>,
    command: ConnectCommand
  ): Promise<void> {
    console.log(
      `[Handler] Connect: conversation=${command.conversation_id}, session=${command.session_id ?? "new"}`
    );

    // Initialize SDK client, optionally resuming a session
    this.sdkClient = new SDKClient({
      config: {
        workspaceDir: this.config.workspaceDir,
        notebooksDir: this.config.notebooksDir,
        dataDir: this.config.dataDir,
        allowedTools: this.config.allowedTools,
        model: this.config.model,
      },
      sessionId: command.session_id,
    });

    this.state.sessionId = command.session_id ?? null;
    this.state.conversationId = command.conversation_id;

    this.send(ws, {
      type: "connected",
      session_id: this.state.sessionId,
    });
  }

  /**
   * Handle query command - send prompt to SDK and stream results.
   */
  private async handleQuery(
    ws: ServerWebSocket<WebSocketData>,
    command: QueryCommand
  ): Promise<void> {
    if (!this.sdkClient) {
      this.sendError(
        ws,
        "NOT_CONNECTED",
        "Not connected - send connect command first",
        false,
        command.message_id
      );
      return;
    }

    if (this.state.isProcessing) {
      this.sendError(
        ws,
        "ALREADY_PROCESSING",
        "Already processing a query - wait for turn_complete or send interrupt",
        false,
        command.message_id
      );
      return;
    }

    console.log(`[Handler] Query: message_id=${command.message_id}`);
    this.state.isProcessing = true;
    this.state.currentMessageId = command.message_id;
    this.translator.reset();

    try {
      for await (const sdkMessage of this.sdkClient.executeQuery(
        command.content
      )) {
        // Update session ID if we learn it
        const sessionId = this.sdkClient.getSessionId();
        if (sessionId && !this.state.sessionId) {
          this.state.sessionId = sessionId;
          console.log(`[Handler] Session ID set: ${sessionId}`);
        }

        // Translate and send events
        for (const event of this.translator.translate(
          sdkMessage,
          command.message_id,
          this.state.sessionId
        )) {
          // Check for notebook creation on tool_start events
          if (event.type === "tool_start") {
            const notebookEvent = this.notebookDetector.checkForNotebook(event);
            if (notebookEvent) {
              console.log(`[Handler] Notebook detected: ${notebookEvent.filename}`);
              this.send(ws, notebookEvent);
            }
          }

          this.send(ws, event);
        }
      }
    } finally {
      this.state.isProcessing = false;
      this.state.currentMessageId = null;
    }
  }

  /**
   * Handle interrupt command - stop current query.
   */
  private async handleInterrupt(
    ws: ServerWebSocket<WebSocketData>
  ): Promise<void> {
    console.log(`[Handler] Interrupt requested`);

    if (this.sdkClient && this.state.isProcessing) {
      await this.sdkClient.interrupt();
    }
  }

  /**
   * Handle snapshot command - create and upload state snapshot.
   */
  private async handleSnapshot(
    ws: ServerWebSocket<WebSocketData>,
    command: SnapshotCommand
  ): Promise<void> {
    console.log(`[Handler] Snapshot requested`);

    // Wait for any in-progress query to complete
    if (this.state.isProcessing) {
      this.sendError(
        ws,
        "ALREADY_PROCESSING",
        "Cannot snapshot while processing - send interrupt first",
        false
      );
      return;
    }

    try {
      await this.snapshotCreator.createAndUpload(command.upload_url);
      this.send(ws, {
        type: "snapshot_complete",
        session_id: this.state.sessionId ?? "",
      });
      console.log(`[Handler] Snapshot uploaded successfully`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Snapshot failed";
      console.error(`[Handler] Snapshot failed:`, error);
      this.sendError(ws, "SNAPSHOT_FAILED", message, false);
    }
  }

  /**
   * Send an outbound event.
   */
  private send(ws: ServerWebSocket<WebSocketData>, event: OutboundEvent): void {
    ws.send(JSON.stringify(event));
  }

  /**
   * Send an error event.
   */
  private sendError(
    ws: ServerWebSocket<WebSocketData>,
    code: ErrorEvent["code"],
    message: string,
    fatal: boolean,
    messageId?: string
  ): void {
    const event: ErrorEvent = {
      type: "error",
      code,
      message,
      fatal,
      message_id: messageId,
    };
    this.send(ws, event);
  }

  /**
   * Cleanup when connection closes.
   */
  async cleanup(): Promise<void> {
    if (this.sdkClient && this.state.isProcessing) {
      await this.sdkClient.interrupt();
    }
  }
}
