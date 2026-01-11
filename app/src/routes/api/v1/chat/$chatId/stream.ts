import { createFileRoute } from "@tanstack/react-router";
import { getMongoConnection } from "@/lib/mongo/connection";
import {
  Chat,
  Message,
  AssistantMessage,
  PermissionRequest,
  Dashboard,
} from "@/lib/mongo/models";
import mongoose from "mongoose";

export const Route = createFileRoute("/api/v1/chat/$chatId/stream")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { chatId } = params;

        // For now, we'll skip auth validation on SSE - the chat ID is already validated client-side
        // In production, you'd want to validate the user owns this chat

        const encoder = new TextEncoder();
        let messageChangeStream: mongoose.mongo.ChangeStream | null = null;
        let permissionChangeStream: mongoose.mongo.ChangeStream | null = null;
        let dashboardChangeStream: mongoose.mongo.ChangeStream | null = null;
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

              // Send initial messages
              const messages = await Message.find({ chatId })
                .sort({ createdAt: 1 })
                .lean()
                .exec();

              const formattedMessages = messages.map((msg) => {
                const base = {
                  id: msg._id.toString(),
                  messageId: msg.messageId,
                  role: (msg as { role: string }).role,
                  createdAt: msg.createdAt,
                };

                if (base.role === "user") {
                  return {
                    ...base,
                    content: (msg as { content: string }).content,
                  };
                } else {
                  // Assistant message
                  const assistantMsg = msg as {
                    status: string;
                    blocks: unknown[];
                    sessionId?: string;
                    costUsd?: number;
                    errorMessage?: string;
                  };
                  return {
                    ...base,
                    status: assistantMsg.status,
                    blocks: assistantMsg.blocks ?? [],
                    sessionId: assistantMsg.sessionId,
                    costUsd: assistantMsg.costUsd,
                    errorMessage: assistantMsg.errorMessage,
                  };
                }
              });

              // Check for pending permission
              const initialPermission = await PermissionRequest.findOne({
                chatId,
                status: "pending",
              })
                .lean()
                .exec();

              // Get initial dashboards
              const initialDashboards = await Dashboard.find({ chatId })
                .sort({ createdAt: -1 })
                .lean()
                .exec();

              const formattedDashboards = initialDashboards.map((d) => ({
                id: d._id.toString(),
                name: d.name,
                displayName: d.displayName,
                notebookPath: d.notebookPath,
                status: d.status,
                errorMessage: d.errorMessage,
                createdAt: d.createdAt,
              }));

              controller.enqueue(
                encoder.encode(
                  `event: init\ndata: ${JSON.stringify({
                    messages: formattedMessages,
                    permission: initialPermission
                      ? {
                          requestId: initialPermission.requestId,
                          toolName: initialPermission.toolName,
                          toolInput: initialPermission.toolInput,
                        }
                      : null,
                    dashboards: formattedDashboards,
                  })}\n\n`
                )
              );

              // Set up change stream for Message collection (only assistant messages)
              const chatObjectId = new mongoose.Types.ObjectId(chatId);
              messageChangeStream = AssistantMessage.watch(
                [{ $match: { "fullDocument.chatId": chatObjectId } }],
                { fullDocument: "updateLookup" }
              );

              messageChangeStream.on("change", (change) => {
                if (
                  change.operationType === "update" ||
                  change.operationType === "insert" ||
                  change.operationType === "replace"
                ) {
                  const doc = change.fullDocument;
                  if (doc) {
                    controller.enqueue(
                      encoder.encode(
                        `event: message\ndata: ${JSON.stringify({
                          id: doc._id.toString(),
                          messageId: doc.messageId,
                          role: "assistant",
                          status: doc.status,
                          blocks: doc.blocks ?? [],
                          sessionId: doc.sessionId,
                          costUsd: doc.costUsd,
                          errorMessage: doc.errorMessage,
                          updatedAt: doc.updatedAt,
                        })}\n\n`
                      )
                    );
                  }
                }
              });

              messageChangeStream.on("error", (error) => {
                console.error("[SSE] Message change stream error:", error);
                controller.enqueue(
                  encoder.encode(
                    `event: error\ndata: ${JSON.stringify({ error: "Stream error" })}\n\n`
                  )
                );
              });

              // Also watch for permission request changes
              permissionChangeStream = PermissionRequest.watch(
                [{ $match: { "fullDocument.chatId": chatObjectId } }],
                { fullDocument: "updateLookup" }
              );

              permissionChangeStream.on("change", (change) => {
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

              // Watch for dashboard changes
              dashboardChangeStream = Dashboard.watch(
                [{ $match: { "fullDocument.chatId": chatObjectId } }],
                { fullDocument: "updateLookup" }
              );

              dashboardChangeStream.on("change", (change) => {
                if (
                  change.operationType === "update" ||
                  change.operationType === "insert"
                ) {
                  const doc = change.fullDocument;
                  if (doc) {
                    controller.enqueue(
                      encoder.encode(
                        `event: dashboard\ndata: ${JSON.stringify({
                          id: doc._id.toString(),
                          name: doc.name,
                          displayName: doc.displayName,
                          notebookPath: doc.notebookPath,
                          status: doc.status,
                          errorMessage: doc.errorMessage,
                          createdAt: doc.createdAt,
                          updatedAt: doc.updatedAt,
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
            if (messageChangeStream) {
              messageChangeStream.close().catch(console.error);
            }
            if (permissionChangeStream) {
              permissionChangeStream.close().catch(console.error);
            }
            if (dashboardChangeStream) {
              dashboardChangeStream.close().catch(console.error);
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
