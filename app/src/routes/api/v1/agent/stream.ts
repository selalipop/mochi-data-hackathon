import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import { AssistantMessage, Machine } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-stream" });

interface StreamPayload {
  chatId: string;
  messageId: string;
  authToken: string;

  // Block identification
  blockIndex: number;
  blockType: "text" | "thinking" | "tool_use" | "tool_result";

  // Sequence number for ordering (per block)
  // Only accept updates where seq > maxSeqSeen
  seq: number;

  // For text/thinking: full accumulated text (not delta)
  fullText?: string;

  // For tool_use: full block data
  toolUseId?: string;
  toolName?: string;
  toolInput?: unknown;

  // For tool_result: result data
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
            blockType: payload.blockType,
            blockIndex: payload.blockIndex,
            seq: payload.seq,
            fullTextLength: payload.fullText?.length,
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

          // Use atomic aggregation pipeline to handle create-or-update without race conditions
          // This ensures we don't create duplicate blocks when requests arrive out of order
          switch (payload.blockType) {
            case "text": {
              await AssistantMessage.collection.updateOne(
                { messageId: payload.messageId },
                [
                  {
                    $set: {
                      blocks: {
                        $let: {
                          vars: {
                            currentBlocks: { $ifNull: ["$blocks", []] },
                            targetIndex: payload.blockIndex,
                            newSeq: payload.seq,
                            newText: payload.fullText || "",
                          },
                          in: {
                            $cond: {
                              // If array already has element at targetIndex
                              if: { $gt: [{ $size: "$$currentBlocks" }, "$$targetIndex"] },
                              then: {
                                // Map over array and update the target element if seq is higher
                                $map: {
                                  input: { $range: [0, { $size: "$$currentBlocks" }] },
                                  as: "idx",
                                  in: {
                                    $cond: {
                                      if: { $eq: ["$$idx", "$$targetIndex"] },
                                      then: {
                                        $cond: {
                                          // Only update if new seq > existing seq
                                          if: {
                                            $gt: [
                                              "$$newSeq",
                                              {
                                                $ifNull: [
                                                  { $getField: { field: "seq", input: { $arrayElemAt: ["$$currentBlocks", "$$idx"] } } },
                                                  -1,
                                                ],
                                              },
                                            ],
                                          },
                                          then: {
                                            $mergeObjects: [
                                              { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                              { text: "$$newText", seq: "$$newSeq" },
                                            ],
                                          },
                                          else: { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                        },
                                      },
                                      else: { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                    },
                                  },
                                },
                              },
                              // Array doesn't have element at targetIndex - pad and add
                              else: {
                                $concatArrays: [
                                  "$$currentBlocks",
                                  // Pad with empty objects if needed
                                  {
                                    $map: {
                                      input: {
                                        $range: [
                                          { $size: "$$currentBlocks" },
                                          "$$targetIndex",
                                        ],
                                      },
                                      as: "padIdx",
                                      in: { type: "text", text: "", seq: -1 },
                                    },
                                  },
                                  // Add the new block
                                  [{ type: "text", text: "$$newText", seq: "$$newSeq" }],
                                ],
                              },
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
            }

            case "thinking": {
              await AssistantMessage.collection.updateOne(
                { messageId: payload.messageId },
                [
                  {
                    $set: {
                      blocks: {
                        $let: {
                          vars: {
                            currentBlocks: { $ifNull: ["$blocks", []] },
                            targetIndex: payload.blockIndex,
                            newSeq: payload.seq,
                            newThinking: payload.fullText || "",
                          },
                          in: {
                            $cond: {
                              if: { $gt: [{ $size: "$$currentBlocks" }, "$$targetIndex"] },
                              then: {
                                $map: {
                                  input: { $range: [0, { $size: "$$currentBlocks" }] },
                                  as: "idx",
                                  in: {
                                    $cond: {
                                      if: { $eq: ["$$idx", "$$targetIndex"] },
                                      then: {
                                        $cond: {
                                          if: {
                                            $gt: [
                                              "$$newSeq",
                                              {
                                                $ifNull: [
                                                  { $getField: { field: "seq", input: { $arrayElemAt: ["$$currentBlocks", "$$idx"] } } },
                                                  -1,
                                                ],
                                              },
                                            ],
                                          },
                                          then: {
                                            $mergeObjects: [
                                              { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                              { thinking: "$$newThinking", seq: "$$newSeq" },
                                            ],
                                          },
                                          else: { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                        },
                                      },
                                      else: { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                    },
                                  },
                                },
                              },
                              else: {
                                $concatArrays: [
                                  "$$currentBlocks",
                                  {
                                    $map: {
                                      input: {
                                        $range: [
                                          { $size: "$$currentBlocks" },
                                          "$$targetIndex",
                                        ],
                                      },
                                      as: "padIdx",
                                      in: { type: "thinking", thinking: "", seq: -1 },
                                    },
                                  },
                                  [{ type: "thinking", thinking: "$$newThinking", seq: "$$newSeq" }],
                                ],
                              },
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
            }

            case "tool_use": {
              // Tool use blocks - handle create and updates with seq ordering
              await AssistantMessage.collection.updateOne(
                { messageId: payload.messageId },
                [
                  {
                    $set: {
                      blocks: {
                        $let: {
                          vars: {
                            currentBlocks: { $ifNull: ["$blocks", []] },
                            targetIndex: payload.blockIndex,
                            newSeq: payload.seq,
                            newInput: payload.toolInput ?? {},
                          },
                          in: {
                            $cond: {
                              // If array already has element at targetIndex
                              if: { $gt: [{ $size: "$$currentBlocks" }, "$$targetIndex"] },
                              then: {
                                // Map over array and update the target element if seq is higher
                                $map: {
                                  input: { $range: [0, { $size: "$$currentBlocks" }] },
                                  as: "idx",
                                  in: {
                                    $cond: {
                                      if: { $eq: ["$$idx", "$$targetIndex"] },
                                      then: {
                                        $cond: {
                                          // Only update if new seq > existing seq
                                          if: {
                                            $gt: [
                                              "$$newSeq",
                                              {
                                                $ifNull: [
                                                  { $getField: { field: "seq", input: { $arrayElemAt: ["$$currentBlocks", "$$idx"] } } },
                                                  -1,
                                                ],
                                              },
                                            ],
                                          },
                                          then: {
                                            $mergeObjects: [
                                              { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                              { input: "$$newInput", seq: "$$newSeq" },
                                            ],
                                          },
                                          else: { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                        },
                                      },
                                      else: { $arrayElemAt: ["$$currentBlocks", "$$idx"] },
                                    },
                                  },
                                },
                              },
                              // Array doesn't have element at targetIndex - pad and add
                              else: {
                                $concatArrays: [
                                  "$$currentBlocks",
                                  {
                                    $map: {
                                      input: {
                                        $range: [
                                          { $size: "$$currentBlocks" },
                                          "$$targetIndex",
                                        ],
                                      },
                                      as: "padIdx",
                                      in: { type: "text", text: "", seq: -1 },
                                    },
                                  },
                                  [
                                    {
                                      type: "tool_use",
                                      id: payload.toolUseId,
                                      name: payload.toolName,
                                      input: "$$newInput",
                                      seq: "$$newSeq",
                                    },
                                  ],
                                ],
                              },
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
            }

            case "tool_result": {
              // Tool result blocks - use same atomic pattern
              await AssistantMessage.collection.updateOne(
                { messageId: payload.messageId },
                [
                  {
                    $set: {
                      blocks: {
                        $let: {
                          vars: {
                            currentBlocks: { $ifNull: ["$blocks", []] },
                            targetIndex: payload.blockIndex,
                          },
                          in: {
                            $cond: {
                              if: { $gt: [{ $size: "$$currentBlocks" }, "$$targetIndex"] },
                              then: "$$currentBlocks",
                              else: {
                                $concatArrays: [
                                  "$$currentBlocks",
                                  {
                                    $map: {
                                      input: {
                                        $range: [
                                          { $size: "$$currentBlocks" },
                                          "$$targetIndex",
                                        ],
                                      },
                                      as: "padIdx",
                                      in: { type: "text", text: "", seq: -1 },
                                    },
                                  },
                                  [
                                    {
                                      type: "tool_result",
                                      tool_use_id: payload.toolUseId,
                                      content: payload.toolOutput,
                                      is_error: payload.isError ?? false,
                                      seq: payload.seq,
                                    },
                                  ],
                                ],
                              },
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
            }
          }

          log.debug("agent/stream: Success", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            blockType: payload.blockType,
            blockIndex: payload.blockIndex,
            seq: payload.seq,
          });
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/stream: Error", {
            error: error instanceof Error ? error.message : error,
          });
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
