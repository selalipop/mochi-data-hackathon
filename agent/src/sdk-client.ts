/**
 * Claude Agent SDK Client Wrapper
 *
 * Wraps the @anthropic-ai/claude-agent-sdk to provide a clean interface
 * for the Go-Between service with streaming and session management.
 */

import { query, type Query, type SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentConfig } from "./types.ts";

export interface SDKClientOptions {
  config: AgentConfig;
  sessionId?: string; // For resuming sessions
}

export class SDKClient {
  private currentQuery: Query | null = null;
  private sessionId: string | null = null;
  private abortController: AbortController | null = null;
  private config: AgentConfig;

  constructor(options: SDKClientOptions) {
    this.config = options.config;
    if (options.sessionId) {
      this.sessionId = options.sessionId;
    }
  }

  /**
   * Execute a query and yield SDK messages as they arrive.
   * With streaming enabled, yields partial messages for real-time updates.
   */
  async *executeQuery(prompt: string): AsyncGenerator<SDKMessage> {
    this.abortController = new AbortController();

    this.currentQuery = query({
      prompt,
      options: {
        cwd: this.config.workspaceDir,
        allowedTools: this.config.allowedTools,
        permissionMode: "bypassPermissions",
        includePartialMessages: true, // Enable streaming
        abortController: this.abortController,
        resume: this.sessionId ?? undefined,
        model: this.config.model,
        pathToClaudeCodeExecutable: "/usr/local/bin/claude",
      },
    });

    try {
      for await (const message of this.currentQuery) {
        // Capture session ID from any message that has it
        if ("session_id" in message && message.session_id) {
          this.sessionId = message.session_id;
        }

        yield message;

        // Stop after result message
        if (message.type === "result") {
          break;
        }
      }
    } finally {
      this.currentQuery = null;
      this.abortController = null;
    }
  }

  /**
   * Interrupt the currently running query.
   */
  async interrupt(): Promise<void> {
    if (this.abortController) {
      this.abortController.abort();
    }
    if (this.currentQuery) {
      try {
        await this.currentQuery.interrupt();
      } catch {
        // Ignore interrupt errors - query may already be done
      }
    }
  }

  /**
   * Check if a query is currently running.
   */
  isRunning(): boolean {
    return this.currentQuery !== null;
  }

  /**
   * Get the current session ID.
   * Will be null until the first query returns messages.
   */
  getSessionId(): string | null {
    return this.sessionId;
  }
}
