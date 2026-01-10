/**
 * Mochi Agent Runner (Go-Between Service)
 *
 * Bridges WebSocket connections from the Mochi backend to the Claude Agent SDK.
 * Runs on Fly.io Machines using Bun runtime.
 *
 * Protocol:
 * - Backend connects via WebSocket with auth token
 * - Backend sends commands: connect, query, interrupt, snapshot
 * - Agent responds with events: connected, text, thinking, tool_start,
 *   tool_result, notebook_ready, turn_complete, error, snapshot_complete
 */

import { loadConfig } from "./config.ts";
import { MessageHandler } from "./message-handler.ts";
import type { WebSocketData } from "./types.ts";

// Load configuration
const config = loadConfig();

console.log(`[Agent] Starting Mochi Agent...`);
console.log(`[Agent] Conversation: ${config.conversationId}`);
console.log(`[Agent] Workspace: ${config.workspaceDir}`);
console.log(`[Agent] Notebooks: ${config.notebooksDir}`);
console.log(`[Agent] Port: ${config.port}`);

// Track connected handler for single-connection mode
let handler: MessageHandler | null = null;

const server = Bun.serve<WebSocketData>({
  port: config.port,

  fetch(req, server) {
    const url = new URL(req.url);

    // Health check endpoint
    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          status: "healthy",
          connected: handler !== null,
          conversation_id: config.conversationId,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // WebSocket upgrade
    if (url.pathname === "/ws") {
      const token = url.searchParams.get("token");

      if (token !== config.wsAuthToken) {
        console.log(`[Agent] Unauthorized connection attempt`);
        return new Response("Unauthorized", { status: 401 });
      }

      // Only allow one connection at a time
      if (handler !== null) {
        console.log(`[Agent] Rejecting connection - already connected`);
        return new Response("Already connected", { status: 409 });
      }

      const upgraded = server.upgrade(req, {
        data: {
          conversationId: config.conversationId,
        } satisfies WebSocketData,
      });

      if (!upgraded) {
        return new Response("WebSocket upgrade failed", { status: 500 });
      }

      return undefined;
    }

    return new Response("Not Found", { status: 404 });
  },

  websocket: {
    open(ws) {
      console.log(`[Agent] Backend connected`);

      // Create new handler for this connection
      handler = new MessageHandler(config);

      // Send initial connected event (before connect command)
      // This acknowledges the WebSocket connection
      ws.send(
        JSON.stringify({
          type: "connected",
          session_id: null,
        })
      );
    },

    async message(ws, message) {
      if (!handler) {
        console.error(`[Agent] Message received but no handler`);
        ws.send(
          JSON.stringify({
            type: "error",
            code: "NOT_CONNECTED",
            message: "No handler available",
            fatal: true,
          })
        );
        return;
      }

      try {
        await handler.handleMessage(ws, message);
      } catch (error) {
        console.error(`[Agent] Unhandled error:`, error);
        ws.send(
          JSON.stringify({
            type: "error",
            code: "SDK_ERROR",
            message: error instanceof Error ? error.message : "Unknown error",
            fatal: true,
          })
        );
      }
    },

    async close(ws, code, reason) {
      console.log(`[Agent] Backend disconnected (code: ${code})`);

      // Cleanup handler
      if (handler) {
        await handler.cleanup();
        handler = null;
      }
    },

    error(ws, error) {
      console.error(`[Agent] WebSocket error:`, error);
    },
  },
});

console.log(`[Agent] Listening on port ${config.port}`);

// Handle graceful shutdown
const shutdown = async () => {
  console.log(`[Agent] Shutting down...`);

  if (handler) {
    await handler.cleanup();
    handler = null;
  }

  server.stop();
  process.exit(0);
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
