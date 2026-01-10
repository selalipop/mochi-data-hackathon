import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

const http = httpRouter();

/**
 * Agent reports session ID after connecting
 */
http.route({
  path: "/agent/session",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = (await request.json()) as {
        machineId: string;
        sessionId: string;
      };

      await ctx.runMutation(internal.machines.updateAgentSession, {
        machineId: body.machineId as Id<"machines">,
        sessionId: body.sessionId,
      });

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Agent streams text/thinking/tool events back to Convex
 */
http.route({
  path: "/agent/stream",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = (await request.json()) as {
        chatId: string;
        messageId: string;
        authToken: string;
        type: "text" | "thinking" | "tool_start" | "tool_result";
        content?: string;
        toolUseId?: string;
        toolName?: string;
        toolInput?: unknown;
        toolOutput?: unknown;
        isError?: boolean;
      };

      // Validate auth token against machine
      const machine = await ctx.runQuery(internal.machines.getByChatInternal, {
        chatId: body.chatId as Id<"chats">,
      });

      if (!machine || machine.wsAuthToken !== body.authToken) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }

      const chatId = body.chatId as Id<"chats">;

      switch (body.type) {
        case "text":
          await ctx.runMutation(internal.streaming.appendText, {
            chatId,
            messageId: body.messageId,
            content: body.content ?? "",
          });
          break;

        case "thinking":
          await ctx.runMutation(internal.streaming.appendThinking, {
            chatId,
            messageId: body.messageId,
            content: body.content ?? "",
          });
          break;

        case "tool_start":
          await ctx.runMutation(internal.streaming.appendToolEvent, {
            chatId,
            messageId: body.messageId,
            event: {
              type: "start",
              toolUseId: body.toolUseId ?? "",
              toolName: body.toolName ?? "",
              input: body.toolInput,
              timestamp: Date.now(),
            },
          });
          break;

        case "tool_result":
          await ctx.runMutation(internal.streaming.appendToolEvent, {
            chatId,
            messageId: body.messageId,
            event: {
              type: "result",
              toolUseId: body.toolUseId ?? "",
              toolName: body.toolName ?? "",
              output: body.toolOutput,
              isError: body.isError ?? false,
              timestamp: Date.now(),
            },
          });
          break;
      }

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Agent reports turn completion - finalize message
 */
http.route({
  path: "/agent/complete",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = (await request.json()) as {
        chatId: string;
        messageId: string;
        authToken: string;
        sessionId: string;
        numTurns: number;
        durationMs: number;
        costUsd?: number;
      };

      // Validate auth token
      const machine = await ctx.runQuery(internal.machines.getByChatInternal, {
        chatId: body.chatId as Id<"chats">,
      });

      if (!machine || machine.wsAuthToken !== body.authToken) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }

      // Complete the stream and finalize the message
      await ctx.runMutation(internal.streaming.complete, {
        chatId: body.chatId as Id<"chats">,
        messageId: body.messageId,
        sessionId: body.sessionId,
      });

      console.log("Turn complete:", {
        chatId: body.chatId,
        messageId: body.messageId,
        numTurns: body.numTurns,
        durationMs: body.durationMs,
      });

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Agent reports an error
 */
http.route({
  path: "/agent/error",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = (await request.json()) as {
        chatId: string;
        messageId: string;
        authToken: string;
        error: string;
        fatal: boolean;
      };

      // Validate auth token
      const machine = await ctx.runQuery(internal.machines.getByChatInternal, {
        chatId: body.chatId as Id<"chats">,
      });

      if (!machine || machine.wsAuthToken !== body.authToken) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }

      await ctx.runMutation(internal.streaming.setError, {
        chatId: body.chatId as Id<"chats">,
        messageId: body.messageId,
        error: body.error,
      });

      console.error("Agent error:", body);

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Agent requests permission for a tool
 */
http.route({
  path: "/agent/permission",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    try {
      const body = (await request.json()) as {
        chatId: string;
        messageId: string;
        authToken: string;
        requestId: string;
        toolName: string;
        toolInput: unknown;
      };

      // Validate auth token
      const machine = await ctx.runQuery(internal.machines.getByChatInternal, {
        chatId: body.chatId as Id<"chats">,
      });

      if (!machine || machine.wsAuthToken !== body.authToken) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }

      await ctx.runMutation(internal.streaming.createPermissionRequest, {
        chatId: body.chatId as Id<"chats">,
        messageId: body.messageId,
        requestId: body.requestId,
        toolName: body.toolName,
        toolInput: body.toolInput,
      });

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Agent polls for permission status
 */
http.route({
  path: "/agent/permission-status",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    try {
      const url = new URL(request.url);
      const requestId = url.searchParams.get("requestId");
      const authToken = url.searchParams.get("authToken");

      if (!requestId || !authToken) {
        return new Response(
          JSON.stringify({ error: "Missing requestId or authToken" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      const result = await ctx.runQuery(internal.streaming.getPermissionStatus, {
        requestId,
      });

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Legacy: Agent reports turn completion (for cost tracking, analytics)
 * @deprecated Use /agent/complete instead
 */
http.route({
  path: "/agent/turn-complete",
  method: "POST",
  handler: httpAction(async (_ctx, request) => {
    try {
      const body = (await request.json()) as {
        chatId: string;
        messageId: string;
        sessionId: string;
        numTurns: number;
        durationMs: number;
        costUsd?: number;
      };

      // For now, just acknowledge the turn completion
      // Future: store cost/usage data for billing
      console.log("Turn complete (legacy):", body);

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

/**
 * Health check endpoint
 */
http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => {
    return new Response(JSON.stringify({ status: "ok" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
