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
  C1CallbackPayload,
  DashboardCallbackPayload,
  ArtifactCallbackPayload,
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
    console.log(`[CallbackSender] Initialized: callbackUrl=${config.callbackUrl}, chatId=${config.chatId}`);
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

    console.log(`[CallbackSender] sendStream: blockType=${payload.blockType}, blockIndex=${payload.blockIndex}, seq=${payload.seq}, messageId=${messageId}`);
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
    console.log(`[CallbackSender] sendPermissionRequest: tool=${toolName}, requestId=${requestId}`);
    const payload: PermissionCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      requestId,
      toolName,
      toolInput,
    };

    // Send the permission request
    await this.post(`${this.config.callbackUrl}/permission`, payload);
    console.log(`[CallbackSender] Permission request sent, polling for response...`);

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
    console.log(`[CallbackSender] sendComplete: messageId=${messageId}, sessionId=${sessionId}, turns=${numTurns}, durationMs=${durationMs}`);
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
    console.error(`[CallbackSender] sendError: messageId=${messageId}, fatal=${fatal}, error=${error}`);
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
   * Send C1 block start event (creates block with isPending=true)
   */
  sendC1Start(messageId: string, blockId: string, prompt: string): void {
    const payload: C1CallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      type: "c1_start",
      blockId,
      prompt,
    };

    this.enqueue(`${this.config.callbackUrl}/c1-stream`, payload);
  }

  /**
   * Send C1 chunk event (appends DSL chunk to block)
   */
  sendC1Chunk(messageId: string, blockId: string, chunk: string): void {
    const payload: C1CallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      type: "c1_chunk",
      blockId,
      chunk,
    };

    this.enqueue(`${this.config.callbackUrl}/c1-stream`, payload);
  }

  /**
   * Send C1 complete event (marks block as complete)
   */
  sendC1Complete(messageId: string, blockId: string, fullDsl: string): void {
    const payload: C1CallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      type: "c1_complete",
      blockId,
      fullDsl,
    };

    this.enqueue(`${this.config.callbackUrl}/c1-stream`, payload);
  }

  /**
   * Send C1 error event (marks block as error)
   */
  sendC1Error(messageId: string, blockId: string, error: string): void {
    const payload: C1CallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      type: "c1_error",
      blockId,
      error,
    };

    this.enqueue(`${this.config.callbackUrl}/c1-stream`, payload);
  }

  /**
   * Send dashboard created event
   */
  sendDashboardCreated(
    messageId: string,
    name: string,
    notebookPath: string,
    displayName?: string
  ): void {
    console.log(`[CallbackSender] sendDashboardCreated: name=${name}, path=${notebookPath}`);
    const payload: DashboardCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      name,
      displayName,
      notebookPath,
      status: "created",
    };

    this.enqueue(`${this.config.callbackUrl}/dashboard`, payload);
  }

  /**
   * Send dashboard error event
   */
  sendDashboardError(
    messageId: string,
    name: string,
    notebookPath: string,
    errorMessage: string
  ): void {
    console.error(`[CallbackSender] sendDashboardError: name=${name}, error=${errorMessage}`);
    const payload: DashboardCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      name,
      notebookPath,
      status: "error",
      errorMessage,
    };

    this.enqueue(`${this.config.callbackUrl}/dashboard`, payload);
  }

  /**
   * Send artifact created event
   */
  sendArtifactCreated(
    messageId: string,
    artifactId: string,
    fileName: string,
    mimeType: string,
    fileSizeBytes: number,
    contentBase64: string,
    sourcePath: string,
    displayName?: string
  ): void {
    console.log(`[CallbackSender] sendArtifactCreated: artifactId=${artifactId}, fileName=${fileName}, size=${fileSizeBytes}`);
    const payload: ArtifactCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      artifactId,
      fileName,
      displayName,
      mimeType,
      fileSizeBytes,
      contentBase64,
      sourcePath,
      status: "created",
    };

    this.enqueue(`${this.config.callbackUrl}/artifact`, payload);
  }

  /**
   * Send artifact error event
   */
  sendArtifactError(
    messageId: string,
    artifactId: string,
    fileName: string,
    sourcePath: string,
    errorMessage: string
  ): void {
    console.error(`[CallbackSender] sendArtifactError: artifactId=${artifactId}, fileName=${fileName}, error=${errorMessage}`);
    const payload: ArtifactCallbackPayload = {
      chatId: this.config.chatId,
      messageId,
      authToken: this.config.authToken,
      artifactId,
      fileName,
      sourcePath,
      status: "error",
      errorMessage,
    };

    this.enqueue(`${this.config.callbackUrl}/artifact`, payload);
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
    const promise = this.post(url, payload)
      .then(() => {
        console.log(`[CallbackSender] Callback succeeded: ${url}`);
      })
      .catch((error) => {
        console.error(`[CallbackSender] CALLBACK FAILED: ${url}`);
        console.error(`[CallbackSender] Error:`, error instanceof Error ? error.message : error);
      });
    this.pendingCallbacks.push(promise);
  }

  /**
   * Make a POST request
   */
  private async post(url: string, payload: unknown): Promise<Response> {
    console.log(`[CallbackSender] POST: ${url}`);
    const startTime = Date.now();

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const durationMs = Date.now() - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[CallbackSender] POST failed: ${url} status=${response.status} durationMs=${durationMs}`);
        console.error(`[CallbackSender] Response body:`, errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      console.log(`[CallbackSender] POST success: ${url} status=${response.status} durationMs=${durationMs}`);
      return response;
    } catch (error) {
      const durationMs = Date.now() - startTime;
      console.error(`[CallbackSender] POST exception: ${url} durationMs=${durationMs}`);
      console.error(`[CallbackSender] Exception:`, error instanceof Error ? error.message : error);
      throw error;
    }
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
