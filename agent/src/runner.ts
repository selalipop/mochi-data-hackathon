/**
 * Mochi Agent Runner (Go-Between Service)
 *
 * Bridges connections from the Mochi backend to the Claude Agent SDK.
 * Runs on Fly.io Machines using Bun runtime.
 *
 * Protocol (HTTP):
 * - Backend POSTs to /query with message content
 * - Agent streams responses via HTTP callbacks to backend
 */

import { loadConfig } from "./config.ts";
import { HttpQueryHandler } from "./http-query-handler.ts";
import type { HttpQueryRequest } from "./types.ts";

// Global unhandled error handlers - MUST be at the top
process.on("uncaughtException", (error: Error) => {
  console.error(`[Agent] UNCAUGHT EXCEPTION:`, error.message);
  console.error(`[Agent] Stack:`, error.stack);
});

process.on("unhandledRejection", (reason: unknown) => {
  console.error(`[Agent] UNHANDLED REJECTION:`, reason);
  if (reason instanceof Error) {
    console.error(`[Agent] Stack:`, reason.stack);
  }
});

// Load configuration
console.log(`[Agent] Loading configuration...`);
const config = loadConfig();

console.log(`[Agent] Starting Mochi Agent...`);
console.log(`[Agent] Conversation: ${config.conversationId}`);
console.log(`[Agent] Workspace: ${config.workspaceDir}`);
console.log(`[Agent] Notebooks: ${config.notebooksDir}`);
console.log(`[Agent] Port: ${config.port}`);
console.log(`[Agent] Model: ${config.model}`);
console.log(`[Agent] Allowed tools: ${config.allowedTools.join(", ")}`);

// HTTP query handler
const httpHandler = new HttpQueryHandler(config);

const server = Bun.serve({
  port: config.port,

  async fetch(req) {
    const url = new URL(req.url);

    // Health check endpoint
    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          status: "healthy",
          httpProcessing: httpHandler.isProcessing(),
          conversation_id: config.conversationId,
          session_id: httpHandler.getSessionId(),
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // HTTP Query endpoint (used by backend)
    if (url.pathname === "/query" && req.method === "POST") {
      try {
        const body = (await req.json()) as HttpQueryRequest;

        // Validate auth token
        if (body.authToken !== config.wsAuthToken) {
          console.log(`[Agent] Unauthorized query attempt`);
          return new Response("Unauthorized", { status: 401 });
        }

        // Check if already processing
        if (httpHandler.isProcessing()) {
          return new Response(
            JSON.stringify({ error: "Already processing a query" }),
            { status: 409, headers: { "Content-Type": "application/json" } }
          );
        }

        // Start processing (async - returns immediately)
        console.log(`[Agent] HTTP query received: messageId=${body.messageId}`);
        httpHandler.handleQuery(body).catch((error: unknown) => {
          console.error(`[Agent] HTTP query failed:`, error);
        });

        return new Response(
          JSON.stringify({ status: "processing", messageId: body.messageId }),
          { status: 202, headers: { "Content-Type": "application/json" } }
        );
      } catch (error) {
        console.error(`[Agent] Invalid query request:`, error);
        return new Response(
          JSON.stringify({ error: "Invalid request body" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    // HTTP Interrupt endpoint
    if (url.pathname === "/interrupt" && req.method === "POST") {
      const token = url.searchParams.get("token");
      if (token !== config.wsAuthToken) {
        return new Response("Unauthorized", { status: 401 });
      }

      await httpHandler.interrupt();
      return new Response(
        JSON.stringify({ status: "interrupted" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response("Not Found", { status: 404 });
  },
});

console.log(`[Agent] Listening on port ${config.port}`);

// Handle graceful shutdown
const shutdown = async () => {
  console.log(`[Agent] Shutting down...`);
  server.stop();
  process.exit(0);
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
