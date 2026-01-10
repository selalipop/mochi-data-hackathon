import { createFileRoute } from "@tanstack/react-router";
import { Types } from "mongoose";
import { ensureConnected } from "@/lib/mongo/connection";
import { ChatStream, Machine, StreamStatus } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-stream" });

interface StreamPayload {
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
}

export const Route = createFileRoute("/api/v1/agent/stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const payload = (await request.json()) as StreamPayload;
          log.debug("agent/stream: Received", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            type: payload.type,
            toolName: payload.toolName,
            contentLength: payload.content?.length,
          });

          await ensureConnected();

          // Validate auth token
          const machine = await Machine.findOne({ chatId: payload.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== payload.authToken) {
            log.warn("agent/stream: Unauthorized", { chatId: payload.chatId });
            return new Response("Unauthorized", { status: 401 });
          }

          // Convert string chatId to ObjectId for native driver queries
          const chatObjectId = new Types.ObjectId(payload.chatId);

          // Handle based on event type
          switch (payload.type) {
            case "text": {
              // Use native MongoDB driver for aggregation pipeline updates
              await ChatStream.collection.updateOne(
                { chatId: chatObjectId, messageId: payload.messageId },
                [
                  {
                    $set: {
                      status: StreamStatus.STREAMING,
                      accumulatedText: {
                        $concat: [
                          { $ifNull: ["$accumulatedText", ""] },
                          payload.content || "",
                        ],
                      },
                      updatedAt: new Date(),
                    },
                  },
                ]
              );
              break;
            }

            case "thinking": {
              // Use native MongoDB driver for aggregation pipeline updates
              await ChatStream.collection.updateOne(
                { chatId: chatObjectId, messageId: payload.messageId },
                [
                  {
                    $set: {
                      thinkingText: {
                        $concat: [
                          { $ifNull: ["$thinkingText", ""] },
                          payload.content || "",
                        ],
                      },
                      updatedAt: new Date(),
                    },
                  },
                ]
              );
              break;
            }

            case "tool_start":
              await ChatStream.findOneAndUpdate(
                { chatId: payload.chatId, messageId: payload.messageId },
                {
                  $push: {
                    toolEvents: {
                      type: "start",
                      toolUseId: payload.toolUseId,
                      toolName: payload.toolName,
                      input: payload.toolInput,
                      timestamp: new Date(),
                    },
                  },
                  $set: { updatedAt: new Date() },
                }
              );
              break;

            case "tool_result":
              await ChatStream.findOneAndUpdate(
                { chatId: payload.chatId, messageId: payload.messageId },
                {
                  $push: {
                    toolEvents: {
                      type: "result",
                      toolUseId: payload.toolUseId,
                      toolName: payload.toolName || "",
                      output: payload.toolOutput,
                      isError: payload.isError,
                      timestamp: new Date(),
                    },
                  },
                  $set: { updatedAt: new Date() },
                }
              );
              break;
          }

          log.debug("agent/stream: Success", { chatId: payload.chatId, messageId: payload.messageId, type: payload.type });
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/stream: Error", { error: error instanceof Error ? error.message : error });
          console.error("[Agent Stream] Error:", error);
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
