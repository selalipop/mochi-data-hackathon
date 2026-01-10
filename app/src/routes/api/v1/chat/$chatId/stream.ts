import { createFileRoute } from "@tanstack/react-router";
import { getMongoConnection } from "@/lib/mongo/connection";
import { ChatStream, Chat, PermissionRequest } from "@/lib/mongo/models";
import mongoose from "mongoose";

export const Route = createFileRoute("/api/v1/chat/$chatId/stream")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { chatId } = params;

        // Get userId from auth header or cookie
        // For now, we'll skip auth validation on SSE - the chat ID is already validated client-side
        // In production, you'd want to validate the user owns this chat

        const encoder = new TextEncoder();
        let changeStream: mongoose.mongo.ChangeStream | null = null;
        let keepAliveInterval: ReturnType<typeof setInterval> | null = null;

        const stream = new ReadableStream({
          async start(controller) {
            try {
              await getMongoConnection();

              // Verify chat exists
              const chat = await Chat.findById(chatId).lean().exec();
              if (!chat) {
                controller.enqueue(
                  encoder.encode(
                    `event: error\ndata: ${JSON.stringify({ error: "Chat not found" })}\n\n`
                  )
                );
                controller.close();
                return;
              }

              // Send initial state
              const initialStream = await ChatStream.findOne({ chatId })
                .lean()
                .exec();
              const initialPermission = await PermissionRequest.findOne({
                chatId,
                status: "pending",
              })
                .lean()
                .exec();

              controller.enqueue(
                encoder.encode(
                  `event: init\ndata: ${JSON.stringify({
                    stream: initialStream
                      ? {
                          messageId: initialStream.messageId,
                          status: initialStream.status,
                          accumulatedText: initialStream.accumulatedText,
                          thinkingText: initialStream.thinkingText,
                          toolEvents: initialStream.toolEvents,
                          c1Blocks: initialStream.c1Blocks,
                          errorMessage: initialStream.errorMessage,
                        }
                      : null,
                    permission: initialPermission
                      ? {
                          requestId: initialPermission.requestId,
                          toolName: initialPermission.toolName,
                          toolInput: initialPermission.toolInput,
                        }
                      : null,
                  })}\n\n`
                )
              );

              // Set up change stream for ChatStream collection
              const chatObjectId = new mongoose.Types.ObjectId(chatId);
              changeStream = ChatStream.watch(
                [{ $match: { "fullDocument.chatId": chatObjectId } }],
                { fullDocument: "updateLookup" }
              );

              changeStream.on("change", (change) => {
                if (
                  change.operationType === "update" ||
                  change.operationType === "insert" ||
                  change.operationType === "replace"
                ) {
                  const doc = change.fullDocument;
                  if (doc) {
                    controller.enqueue(
                      encoder.encode(
                        `event: stream\ndata: ${JSON.stringify({
                          messageId: doc.messageId,
                          status: doc.status,
                          accumulatedText: doc.accumulatedText,
                          thinkingText: doc.thinkingText,
                          toolEvents: doc.toolEvents,
                          c1Blocks: doc.c1Blocks,
                          errorMessage: doc.errorMessage,
                        })}\n\n`
                      )
                    );
                  }
                }
              });

              changeStream.on("error", (error) => {
                console.error("[SSE] Change stream error:", error);
                controller.enqueue(
                  encoder.encode(
                    `event: error\ndata: ${JSON.stringify({ error: "Stream error" })}\n\n`
                  )
                );
              });

              // Also watch for permission request changes
              const permissionStream = PermissionRequest.watch(
                [{ $match: { "fullDocument.chatId": chatObjectId } }],
                { fullDocument: "updateLookup" }
              );

              permissionStream.on("change", (change) => {
                if (
                  change.operationType === "update" ||
                  change.operationType === "insert"
                ) {
                  const doc = change.fullDocument;
                  if (doc) {
                    controller.enqueue(
                      encoder.encode(
                        `event: permission\ndata: ${JSON.stringify({
                          requestId: doc.requestId,
                          toolName: doc.toolName,
                          toolInput: doc.toolInput,
                          status: doc.status,
                        })}\n\n`
                      )
                    );
                  }
                }
              });

              // Keep-alive ping every 30 seconds
              keepAliveInterval = setInterval(() => {
                try {
                  controller.enqueue(encoder.encode(`: ping\n\n`));
                } catch {
                  // Controller might be closed
                  if (keepAliveInterval) clearInterval(keepAliveInterval);
                }
              }, 30000);
            } catch (error) {
              console.error("[SSE] Setup error:", error);
              controller.enqueue(
                encoder.encode(
                  `event: error\ndata: ${JSON.stringify({
                    error:
                      error instanceof Error ? error.message : "Unknown error",
                  })}\n\n`
                )
              );
              controller.close();
            }
          },

          cancel() {
            if (changeStream) {
              changeStream.close().catch(console.error);
            }
            if (keepAliveInterval) {
              clearInterval(keepAliveInterval);
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          },
        });
      },
    },
  },
});
