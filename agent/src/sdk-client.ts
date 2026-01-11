/**
 * Claude Agent SDK Client Wrapper
 *
 * Wraps the @anthropic-ai/claude-agent-sdk to provide a clean interface
 * for the Go-Between service with streaming and session management.
 */

import {
  query,
  type Query,
  type SDKMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type { AgentConfig } from "./types.ts";
import type { Config } from "./config.ts";
import type { CallbackSender } from "./callback-sender.ts";
import { existsSync } from "node:fs";
import { dashboardMcpServer } from "./dashboard-tool.ts";
import { artifactMcpServer } from "./artifact-tool.ts";

// C1 callback context (kept for interface compatibility, C1 disabled for now)
export interface C1CallbackContext {
  sender: CallbackSender;
  messageId: string;
}

export interface SDKClientOptions {
  config: AgentConfig;
  fullConfig: Config; // Full config for C1 and other features
  sessionId?: string; // For resuming sessions
}

export class SDKClient {
  private currentQuery: Query | null = null;
  private sessionId: string | null = null;
  private abortController: AbortController | null = null;
  private config: AgentConfig;
  // C1 disabled for now due to Zod version conflicts
  private c1CallbackContext: C1CallbackContext | null = null;

  constructor(options: SDKClientOptions) {
    console.log("[SDKClient] Constructor called");
    console.log("[SDKClient] Config:", JSON.stringify({
      workspaceDir: options.config.workspaceDir,
      notebooksDir: options.config.notebooksDir,
      dataDir: options.config.dataDir,
      allowedTools: options.config.allowedTools,
      model: options.config.model,
    }));

    this.config = options.config;
    if (options.sessionId) {
      this.sessionId = options.sessionId;
      console.log("[SDKClient] Resuming session:", options.sessionId);
    }

    // Check if Claude Code executable exists
    const claudePath = "/usr/local/bin/claude";
    const claudeExists = existsSync(claudePath);
    console.log(`[SDKClient] Claude Code executable at ${claudePath}: ${claudeExists ? "EXISTS" : "NOT FOUND"}`);

    // Check if ANTHROPIC_API_KEY is set
    const apiKeyPreview = process.env.ANTHROPIC_API_KEY
      ? `${process.env.ANTHROPIC_API_KEY.substring(0, 10)}...`
      : "NOT SET";
    console.log(`[SDKClient] ANTHROPIC_API_KEY: ${apiKeyPreview}`);

    // C1 disabled for now due to Zod version conflicts
    console.log("[SDKClient] C1 disabled");

    console.log("[SDKClient] Constructor complete");
  }

  /**
   * Set the C1 callback context for streaming updates.
   * Must be called before executeQuery when C1 is enabled.
   */
  setC1CallbackContext(context: C1CallbackContext): void {
    this.c1CallbackContext = context;
  }

  /**
   * Clear the C1 callback context after query completes.
   */
  clearC1CallbackContext(): void {
    this.c1CallbackContext = null;
  }

  /**
   * Execute a query and yield SDK messages as they arrive.
   * With streaming enabled, yields partial messages for real-time updates.
   */
  async *executeQuery(prompt: string): AsyncGenerator<SDKMessage> {
    console.log("[SDKClient] executeQuery START");
    console.log("[SDKClient] Prompt length:", prompt.length);
    console.log("[SDKClient] Prompt preview:", prompt.substring(0, 200));

    this.abortController = new AbortController();
    console.log("[SDKClient] AbortController created");

    // Build allowed tools list (C1 disabled, dashboard and artifacts enabled)
    const allowedTools = [
      ...this.config.allowedTools,
      "mcp__dashboard-tools__PublishNotebookAsDashboard",
      "mcp__artifact-tools__CreateFileArtifact",
    ];
    console.log("[SDKClient] Allowed tools:", allowedTools.join(", "));

    const queryOptions = {
      cwd: this.config.workspaceDir,
      // Use Claude Code's default tools and system prompt
      tools: { type: "preset" as const, preset: "claude_code" as const },
      systemPrompt: {
        type: "preset" as const,
        preset: "claude_code" as const,
        append: `

## Dashboard Publishing

You can publish Jupyter notebooks as interactive marimo dashboards using the PublishNotebookAsDashboard tool.

When users request a dashboard or want to visualize data analysis results:
1. Create a Jupyter notebook (.ipynb) with the analysis in ${this.config.notebooksDir}
2. Use the PublishNotebookAsDashboard tool to convert and publish it
3. Provide the user with the dashboard URL (accessible at /dashboard/{dashboardName})

The marimo server auto-updates, so dashboards are immediately accessible after publishing.
Dashboards are stored in ${this.config.dashboardsDir}.

## File Artifacts

You can create downloadable file artifacts using the CreateFileArtifact tool.

When users want to download or export files from the workspace:
1. Create the file in the workspace (${this.config.workspaceDir})
2. Use CreateFileArtifact to make it downloadable
3. The artifact will be available for download in the chat interface

Supported: Any file type up to 10MB (CSV, JSON, images, PDFs, etc.)
`,
      },
      // Add MCP servers for custom tools
      mcpServers: {
        "dashboard-tools": dashboardMcpServer,
        "artifact-tools": artifactMcpServer,
      },
      allowedTools,
      permissionMode: "bypassPermissions" as const,
      allowDangerouslySkipPermissions: true, // Required when using bypassPermissions
      includePartialMessages: true,
      abortController: this.abortController,
      resume: this.sessionId ?? undefined,
      model: this.config.model,
      pathToClaudeCodeExecutable: "/usr/local/bin/claude",
    };

    console.log("[SDKClient] Query options:", JSON.stringify({
      cwd: queryOptions.cwd,
      tools: queryOptions.tools,
      systemPrompt: queryOptions.systemPrompt,
      allowedTools: queryOptions.allowedTools,
      permissionMode: queryOptions.permissionMode,
      allowDangerouslySkipPermissions: queryOptions.allowDangerouslySkipPermissions,
      includePartialMessages: queryOptions.includePartialMessages,
      resume: queryOptions.resume,
      model: queryOptions.model,
      pathToClaudeCodeExecutable: queryOptions.pathToClaudeCodeExecutable,
    }));

    console.log("[SDKClient] Calling query() function...");
    try {
      this.currentQuery = query({
        prompt,
        options: queryOptions,
      });
      console.log("[SDKClient] query() returned, got async generator");
    } catch (error) {
      console.error("[SDKClient] query() threw synchronously:", error);
      console.error("[SDKClient] Error type:", (error as Error)?.constructor?.name);
      console.error("[SDKClient] Error message:", (error as Error)?.message);
      console.error("[SDKClient] Error stack:", (error as Error)?.stack);
      throw error;
    }

    let messageCount = 0;
    console.log("[SDKClient] Starting to iterate over messages...");

    // Start a heartbeat to show we're still waiting
    const heartbeatInterval = setInterval(() => {
      console.log(`[SDKClient] Heartbeat: waiting for first message... (${messageCount} received so far)`);
    }, 5000);

    try {
      // Get the async iterator
      const iterator = this.currentQuery[Symbol.asyncIterator]();

      // Wait for first message with timeout
      console.log("[SDKClient] Waiting for first message (10s timeout)...");
      const firstMessagePromise = iterator.next();
      const timeoutPromise = new Promise<{ done: true; value: undefined }>((_, reject) => {
        setTimeout(() => reject(new Error("Timeout waiting for first SDK message after 10 seconds")), 10000);
      });

      let result = await Promise.race([firstMessagePromise, timeoutPromise]);
      clearInterval(heartbeatInterval);

      while (!result.done) {
        const message = result.value;
        messageCount++;
        console.log(`[SDKClient] Message #${messageCount} received:`, JSON.stringify({
          type: message.type,
          hasSessionId: "session_id" in message && !!message.session_id,
        }));

        // Capture session ID from any message that has it
        if ("session_id" in message && message.session_id) {
          this.sessionId = message.session_id;
          console.log("[SDKClient] Session ID captured:", this.sessionId);
        }

        yield message;

        // Stop after result message
        if (message.type === "result") {
          console.log("[SDKClient] Result message received, stopping iteration");
          break;
        }

        // Get next message
        result = await iterator.next();
      }
      console.log(`[SDKClient] Iteration complete, total messages: ${messageCount}`);
    } catch (error) {
      clearInterval(heartbeatInterval);
      console.error("[SDKClient] Error during message iteration:", error);
      console.error("[SDKClient] Error type:", (error as Error)?.constructor?.name);
      console.error("[SDKClient] Error message:", (error as Error)?.message);
      console.error("[SDKClient] Error stack:", (error as Error)?.stack);
      throw error;
    } finally {
      console.log("[SDKClient] executeQuery cleanup (finally block)");
      this.currentQuery = null;
      this.abortController = null;
    }

    console.log("[SDKClient] executeQuery END");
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
