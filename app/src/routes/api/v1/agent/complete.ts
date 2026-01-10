import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import {
  ChatStream,
  Machine,
  Message,
  Chat,
  StreamStatus,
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
            log.warn("agent/complete: Unauthorized", { chatId: payload.chatId });
            return new Response("Unauthorized", { status: 401 });
          }

          // Get the stream to get accumulated text
          const stream = await ChatStream.findOne({
            chatId: payload.chatId,
            messageId: payload.messageId,
          })
            .lean()
            .exec();

          if (stream && stream.accumulatedText) {
            log.debug("agent/complete: Creating assistant message", {
              chatId: payload.chatId,
              messageId: payload.messageId,
              textLength: stream.accumulatedText.length,
            });
            // Create the assistant message from accumulated text
            await Message.create({
              chatId: payload.chatId,
              messageId: `${payload.messageId}-assistant`,
              role: "assistant",
              content: stream.accumulatedText,
            });
          } else {
            log.warn("agent/complete: No accumulated text found", {
              chatId: payload.chatId,
              messageId: payload.messageId,
              hasStream: !!stream,
            });
          }

          // Update stream status to complete
          await ChatStream.findOneAndUpdate(
            { chatId: payload.chatId, messageId: payload.messageId },
            {
              status: StreamStatus.COMPLETE,
              updatedAt: new Date(),
            }
          );

          // Update machine with new session ID
          await Machine.findOneAndUpdate(
            { chatId: payload.chatId },
            {
              agentSessionId: payload.sessionId,
              updatedAt: new Date(),
            }
          );
          log.debug("agent/complete: Updated session ID", { chatId: payload.chatId, sessionId: payload.sessionId });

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
          log.error("agent/complete: Error", { error: error instanceof Error ? error.message : error });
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
