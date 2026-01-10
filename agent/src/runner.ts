/**
 * Mochi Agent Runner (Go-Between Service)
 *
 * Bridges connections from the Mochi backend to the Claude Agent SDK.
 * Runs on Fly.io Machines using Bun runtime.
 *
 * Protocol (WebSocket - legacy):
 * - Backend connects via WebSocket with auth token
 * - Backend sends commands: connect, query, interrupt, snapshot
 * - Agent responds with events via WebSocket
 *
 * Protocol (HTTP - primary):
 * - Convex POSTs to /query with message content
 * - Agent streams responses via HTTP callbacks to Convex
 */

import { loadConfig } from "./config.ts";
import { MessageHandler } from "./message-handler.ts";
import { HttpQueryHandler } from "./http-query-handler.ts";
import type { WebSocketData, HttpQueryRequest } from "./types.ts";

// Load configuration
const config = loadConfig();

console.log(`[Agent] Starting Mochi Agent...`);
console.log(`[Agent] Conversation: ${config.conversationId}`);
console.log(`[Agent] Workspace: ${config.workspaceDir}`);
console.log(`[Agent] Notebooks: ${config.notebooksDir}`);
console.log(`[Agent] Port: ${config.port}`);

// Track connected wsHandler for WebSocket mode (legacy)
let wsHandler: MessageHandler | null = null;

// HTTP query wsHandler (primary mode)
const httpHandler = new HttpQueryHandler(config);

const server = Bun.serve<WebSocketData>({
  port: config.port,

  async fetch(req, server) {
    const url = new URL(req.url);

    // Health check endpoint
    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          status: "healthy",
          wsConnected: wsHandler !== null,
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

    // HTTP Query endpoint (primary - used by Convex)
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

    // WebSocket upgrade (legacy - for direct connections)
    if (url.pathname === "/ws") {
      const token = url.searchParams.get("token");

      if (token !== config.wsAuthToken) {
        console.log(`[Agent] Unauthorized WS connection attempt`);
        return new Response("Unauthorized", { status: 401 });
      }

      // Only allow one WebSocket connection at a time
      if (wsHandler !== null) {
        console.log(`[Agent] Rejecting WS connection - already connected`);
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

      // Create new wsHandler for this connection
      wsHandler = new MessageHandler(config);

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
      if (!wsHandler) {
        console.error(`[Agent] Message received but no wsHandler`);
        ws.send(
          JSON.stringify({
            type: "error",
            code: "NOT_CONNECTED",
            message: "No wsHandler available",
            fatal: true,
          })
        );
        return;
      }

      try {
        await wsHandler.handleMessage(ws, message);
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

      // Cleanup wsHandler
      if (wsHandler) {
        await wsHandler.cleanup();
        wsHandler = null;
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

  if (wsHandler) {
    await wsHandler.cleanup();
    wsHandler = null;
  }

  server.stop();
  process.exit(0);
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
