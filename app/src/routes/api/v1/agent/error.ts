import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import { AssistantMessage, AssistantStatus, Machine } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-error" });

interface ErrorPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  error: string;
  fatal: boolean;
}

export const Route = createFileRoute("/api/v1/agent/error")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const payload = (await request.json()) as ErrorPayload;
          log.error("agent/error: Received error from agent", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            fatal: payload.fatal,
            error: payload.error,
          });

          await ensureConnected();

          // Validate auth token
          const machine = await Machine.findOne({ chatId: payload.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== payload.authToken) {
            log.warn("agent/error: Unauthorized", { chatId: payload.chatId });
            return new Response("Unauthorized", { status: 401 });
          }

          // Update assistant message status to error
          await AssistantMessage.findOneAndUpdate(
            { messageId: payload.messageId },
            {
              status: AssistantStatus.ERROR,
              errorMessage: payload.error,
              updatedAt: new Date(),
            }
          );
          log.info("agent/error: Message status updated to error", {
            chatId: payload.chatId,
            messageId: payload.messageId,
          });

          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/error: Callback handler error", {
            error: error instanceof Error ? error.message : error,
          });
          console.error("[Agent Error Callback] Error:", error);
          return new Response(
            JSON.stringify({
              error: error instanceof Error ? error.message : "Unknown error",
            }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});
