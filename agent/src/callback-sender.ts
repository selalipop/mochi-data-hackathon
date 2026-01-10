/**
 * Callback Sender
 *
 * Sends streaming events to Convex via HTTP callbacks.
 * Used when receiving queries via HTTP instead of WebSocket.
 */

import type {
  StreamCallbackPayload,
  PermissionCallbackPayload,
  CompleteCallbackPayload,
  ErrorCallbackPayload,
} from "./types.ts";

export interface CallbackSenderConfig {
  callbackUrl: string;
  authToken: string;
  chatId: string;
}

export class CallbackSender {
  private config: CallbackSenderConfig;
  private pendingCallbacks: Promise<void>[] = [];

  constructor(config: CallbackSenderConfig) {
    this.config = config;
  }

  /**
   * Send a streaming event (text, thinking, tool_start, tool_result)
   */
  sendStream(messageId: string, payload: Omit<StreamCallbackPayload, "chatId" | "messageId" | "authToken">): void {
    const fullPayload: StreamCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      ...payload,
    };

    this.enqueue(`${this.config.callbackUrl}/stream`, fullPayload);
  }

  /**
   * Send a permission request
   */
  async sendPermissionRequest(
    messageId: string,
    requestId: string,
    toolName: string,
    toolInput: unknown
  ): Promise<{ approved: boolean; message?: string }> {
    const payload: PermissionCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      requestId,
      toolName,
      toolInput,
    };

    // Send the permission request
    const response = await this.post(`${this.config.callbackUrl}/permission`, payload);

    // Poll for permission response
    return this.pollForPermission(requestId);
  }

  /**
   * Send turn complete event
   */
  sendComplete(
    messageId: string,
    sessionId: string,
    numTurns: number,
    durationMs: number,
    costUsd?: number
  ): void {
    const payload: CompleteCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      sessionId,
      numTurns,
      durationMs,
      costUsd,
    };

    this.enqueue(`${this.config.callbackUrl}/complete`, payload);
  }

  /**
   * Send error event
   */
  sendError(messageId: string, error: string, fatal: boolean): void {
    const payload: ErrorCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      error,
      fatal,
    };

    this.enqueue(`${this.config.callbackUrl}/error`, payload);
  }

  /**
   * Wait for all pending callbacks to complete
   */
  async flush(): Promise<void> {
    await Promise.all(this.pendingCallbacks);
    this.pendingCallbacks = [];
  }

  /**
   * Enqueue a callback (fire-and-forget with tracking)
   */
  private enqueue(url: string, payload: unknown): void {
    const promise = this.post(url, payload).catch((error) => {
      console.error(`[CallbackSender] Failed to send callback to ${url}:`, error);
    });
    this.pendingCallbacks.push(promise);
  }

  /**
   * Make a POST request
   */
  private async post(url: string, payload: unknown): Promise<Response> {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${await response.text()}`);
    }

    return response;
  }

  /**
   * Poll Convex for permission response
   */
  private async pollForPermission(
    requestId: string
  ): Promise<{ approved: boolean; message?: string }> {
    const POLL_INTERVAL_MS = 500;
    const TIMEOUT_MS = 60000;
    const startTime = Date.now();

    while (Date.now() - startTime < TIMEOUT_MS) {
      try {
        const response = await fetch(
          `${this.config.callbackUrl}/permission-status?requestId=${requestId}&authToken=${this.config.authToken}`
        );

        if (response.ok) {
          const data = await response.json() as { status: string; message?: string };

          if (data.status === "approved") {
            return { approved: true };
          } else if (data.status === "denied") {
            return { approved: false, message: data.message };
          }
          // status === "pending" - keep polling
        }
      } catch (error) {
        console.error(`[CallbackSender] Error polling permission status:`, error);
      }

      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }

    // Timeout - deny by default
    return { approved: false, message: "Permission request timed out" };
  }
}
