import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * Message within a chat - represents a single exchange
 */
const messageValidator = v.object({
  id: v.string(),
  role: v.union(v.literal("user"), v.literal("assistant")),
  content: v.string(),
  createdAt: v.number(),
});

export default defineSchema({
  /**
   * Users of the application
   */
  users: defineTable({
    // External auth ID (e.g., from Supabase)
    externalId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_external_id", ["externalId"]),

  /**
   * Chats - each contains a series of messages
   */
  chats: defineTable({
    userId: v.id("users"),
    title: v.optional(v.string()),
    messages: v.array(messageValidator),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_updated", ["userId", "updatedAt"]),

  /**
   * Fly Machines - one per chat, runs the go-between agent
   */
  machines: defineTable({
    chatId: v.id("chats"),
    flyMachineId: v.string(),
    flyAppName: v.string(),
    region: v.string(),
    state: v.union(
      v.literal("creating"),
      v.literal("started"),
      v.literal("stopped"),
      v.literal("destroyed"),
      v.literal("error")
    ),
    privateIp: v.optional(v.string()),
    wsAuthToken: v.string(),
    agentSessionId: v.optional(v.string()),
    lastHealthCheck: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_chat", ["chatId"])
    .index("by_fly_machine", ["flyMachineId"])
    .index("by_state", ["state"]),

  /**
   * Chat Streams - real-time streaming state for agent responses
   */
  chatStreams: defineTable({
    chatId: v.id("chats"),
    messageId: v.string(),
    status: v.union(
      v.literal("idle"),
      v.literal("streaming"),
      v.literal("awaiting_permission"),
      v.literal("complete"),
      v.literal("error")
    ),
    accumulatedText: v.string(),
    thinkingText: v.optional(v.string()),
    toolEvents: v.array(
      v.object({
        type: v.union(v.literal("start"), v.literal("result")),
        toolUseId: v.string(),
        toolName: v.string(),
        input: v.optional(v.any()),
        output: v.optional(v.any()),
        isError: v.optional(v.boolean()),
        timestamp: v.number(),
      })
    ),
    c1Blocks: v.optional(
      v.array(
        v.object({
          blockId: v.string(),
          prompt: v.string(),
          dsl: v.string(),
          isPending: v.boolean(),
          isError: v.boolean(),
          errorMessage: v.optional(v.string()),
          createdAt: v.optional(v.number()),
          completedAt: v.optional(v.number()),
        })
      )
    ),
    errorMessage: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_chat", ["chatId"]),

  /**
   * Permission Requests - tracks tool permission requests from agent
   */
  permissionRequests: defineTable({
    chatId: v.id("chats"),
    messageId: v.string(),
    requestId: v.string(),
    toolName: v.string(),
    toolInput: v.any(),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("denied")
    ),
    denialMessage: v.optional(v.string()),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
  })
    .index("by_chat", ["chatId"])
    .index("by_request_id", ["requestId"])
    .index("by_chat_pending", ["chatId", "status"]),
});
