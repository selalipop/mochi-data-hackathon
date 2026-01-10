import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import { ChatStream, Machine, StreamStatus } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-c1-stream" });

interface C1StreamPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  type: "c1_start" | "c1_chunk" | "c1_complete" | "c1_error";
  blockId: string;
  prompt?: string;
  chunk?: string;
  fullDsl?: string;
  error?: string;
}

export const Route = createFileRoute("/api/v1/agent/c1-stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const payload = (await request.json()) as C1StreamPayload;
          log.debug("agent/c1-stream: Received", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            type: payload.type,
            blockId: payload.blockId,
            chunkLength: payload.chunk?.length,
          });

          await ensureConnected();

          // Validate auth token
          const machine = await Machine.findOne({ chatId: payload.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== payload.authToken) {
            log.warn("agent/c1-stream: Unauthorized", { chatId: payload.chatId });
            return new Response("Unauthorized", { status: 401 });
          }

          switch (payload.type) {
            case "c1_start":
              // Create new C1 block with isPending=true
              await ChatStream.findOneAndUpdate(
                { chatId: payload.chatId, messageId: payload.messageId },
                {
                  $push: {
                    c1Blocks: {
                      blockId: payload.blockId,
                      prompt: payload.prompt,
                      dsl: "",
                      isPending: true,
                      isError: false,
                      createdAt: new Date(),
                    },
                  },
                  $set: {
                    status: StreamStatus.STREAMING,
                    updatedAt: new Date(),
                  },
                },
                { upsert: true }
              );
              break;

            case "c1_chunk":
              // Append DSL chunk to specific block using aggregation pipeline
              await ChatStream.updateOne(
                {
                  chatId: payload.chatId,
                  messageId: payload.messageId,
                  "c1Blocks.blockId": payload.blockId,
                },
                [
                  {
                    $set: {
                      c1Blocks: {
                        $map: {
                          input: "$c1Blocks",
                          as: "block",
                          in: {
                            $cond: {
                              if: { $eq: ["$$block.blockId", payload.blockId] },
                              then: {
                                $mergeObjects: [
                                  "$$block",
                                  {
                                    dsl: {
                                      $concat: [
                                        { $ifNull: ["$$block.dsl", ""] },
                                        payload.chunk || "",
                                      ],
                                    },
                                  },
                                ],
                              },
                              else: "$$block",
                            },
                          },
                        },
                      },
                      updatedAt: new Date(),
                    },
                  },
                ]
              );
              break;

            case "c1_complete":
              // Mark block as complete with final DSL
              await ChatStream.updateOne(
                {
                  chatId: payload.chatId,
                  messageId: payload.messageId,
                  "c1Blocks.blockId": payload.blockId,
                },
                {
                  $set: {
                    "c1Blocks.$.isPending": false,
                    "c1Blocks.$.dsl": payload.fullDsl,
                    "c1Blocks.$.completedAt": new Date(),
                    updatedAt: new Date(),
                  },
                }
              );
              break;

            case "c1_error":
              // Mark block as error
              await ChatStream.updateOne(
                {
                  chatId: payload.chatId,
                  messageId: payload.messageId,
                  "c1Blocks.blockId": payload.blockId,
                },
                {
                  $set: {
                    "c1Blocks.$.isPending": false,
                    "c1Blocks.$.isError": true,
                    "c1Blocks.$.errorMessage": payload.error,
                    updatedAt: new Date(),
                  },
                }
              );
              break;
          }

          log.debug("agent/c1-stream: Success", { chatId: payload.chatId, messageId: payload.messageId, type: payload.type, blockId: payload.blockId });
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/c1-stream: Error", { error: error instanceof Error ? error.message : error });
          console.error("[Agent C1 Stream] Error:", error);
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
