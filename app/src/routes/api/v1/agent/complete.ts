import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import {
  AssistantMessage,
  AssistantStatus,
  Machine,
  Chat,
} from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-complete" });

interface CompletePayload {
  chatId: string;
  messageId: string;
  authToken: string;
  sessionId: string;
  numTurns: number;
  durationMs: number;
  costUsd?: number;
}

export const Route = createFileRoute("/api/v1/agent/complete")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const payload = (await request.json()) as CompletePayload;
          log.info("agent/complete: Received", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            sessionId: payload.sessionId,
            numTurns: payload.numTurns,
            durationMs: payload.durationMs,
            costUsd: payload.costUsd,
          });

          await ensureConnected();

          // Validate auth token
          const machine = await Machine.findOne({ chatId: payload.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== payload.authToken) {
            log.warn("agent/complete: Unauthorized", {
              chatId: payload.chatId,
            });
            return new Response("Unauthorized", { status: 401 });
          }

          // Update assistant message status to complete
          const result = await AssistantMessage.findOneAndUpdate(
            { messageId: payload.messageId },
            {
              status: AssistantStatus.COMPLETE,
              sessionId: payload.sessionId,
              costUsd: payload.costUsd,
              updatedAt: new Date(),
            }
          );

          if (!result) {
            log.warn("agent/complete: Message not found", {
              chatId: payload.chatId,
              messageId: payload.messageId,
            });
          }

          // Update machine with new session ID
          await Machine.findOneAndUpdate(
            { chatId: payload.chatId },
            {
              agentSessionId: payload.sessionId,
              updatedAt: new Date(),
            }
          );
          log.debug("agent/complete: Updated session ID", {
            chatId: payload.chatId,
            sessionId: payload.sessionId,
          });

          // Update chat timestamp
          await Chat.findByIdAndUpdate(payload.chatId, {
            updatedAt: new Date(),
          });

          log.info("agent/complete: Success", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            numTurns: payload.numTurns,
            durationMs: payload.durationMs,
          });

          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/complete: Error", {
            error: error instanceof Error ? error.message : error,
          });
          console.error("[Agent Complete] Error:", error);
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
