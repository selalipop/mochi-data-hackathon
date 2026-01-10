import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

/**
 * Append streaming text to a chat stream
 */
export const appendText = internalMutation({
  args: {
    chatId: v.id("chats"),
    messageId: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (stream) {
      await ctx.db.patch(stream._id, {
        accumulatedText: stream.accumulatedText + args.content,
        status: "streaming",
        updatedAt: Date.now(),
      });
    } else {
      // Create stream if it doesn't exist
      await ctx.db.insert("chatStreams", {
        chatId: args.chatId,
        messageId: args.messageId,
        status: "streaming",
        accumulatedText: args.content,
        toolEvents: [],
        updatedAt: Date.now(),
      });
    }
  },
});

/**
 * Append thinking text to a chat stream
 */
export const appendThinking = internalMutation({
  args: {
    chatId: v.id("chats"),
    messageId: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (stream) {
      await ctx.db.patch(stream._id, {
        thinkingText: args.content,
        status: "streaming",
        updatedAt: Date.now(),
      });
    }
  },
});

/**
 * Append a tool event to a chat stream
 */
export const appendToolEvent = internalMutation({
  args: {
    chatId: v.id("chats"),
    messageId: v.string(),
    event: v.object({
      type: v.union(v.literal("start"), v.literal("result")),
      toolUseId: v.string(),
      toolName: v.string(),
      input: v.optional(v.any()),
      output: v.optional(v.any()),
      isError: v.optional(v.boolean()),
      timestamp: v.number(),
    }),
  },
  handler: async (ctx, args) => {
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (stream) {
      // Keep only last 50 tool events to prevent unbounded growth
      const events = [...stream.toolEvents, args.event].slice(-50);
      await ctx.db.patch(stream._id, {
        toolEvents: events,
        status: "streaming",
        updatedAt: Date.now(),
      });
    }
  },
});

/**
 * Complete a streaming response - finalize the message
 */
export const complete = internalMutation({
  args: {
    chatId: v.id("chats"),
    messageId: v.string(),
    sessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (!stream) return;

    // Add the completed assistant message to the chat
    const chat = await ctx.db.get(args.chatId);
    if (chat && stream.accumulatedText) {
      const newMessage = {
        id: args.messageId,
        role: "assistant" as const,
        content: stream.accumulatedText,
        createdAt: Date.now(),
      };

      await ctx.db.patch(args.chatId, {
        messages: [...chat.messages, newMessage],
        updatedAt: Date.now(),
      });
    }

    // Update machine with session ID
    const machine = await ctx.db
      .query("machines")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (machine) {
      await ctx.db.patch(machine._id, {
        agentSessionId: args.sessionId,
        updatedAt: Date.now(),
      });
    }

    // Reset stream state
    await ctx.db.patch(stream._id, {
      status: "complete",
      accumulatedText: "",
      thinkingText: undefined,
      toolEvents: [],
      updatedAt: Date.now(),
    });
  },
});

/**
 * Mark a stream as errored
 */
export const setError = internalMutation({
  args: {
    chatId: v.id("chats"),
    messageId: v.string(),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (stream) {
      await ctx.db.patch(stream._id, {
        status: "error",
        errorMessage: args.error,
        updatedAt: Date.now(),
      });
    }
  },
});

/**
 * Create a permission request
 */
export const createPermissionRequest = internalMutation({
  args: {
    chatId: v.id("chats"),
    messageId: v.string(),
    requestId: v.string(),
    toolName: v.string(),
    toolInput: v.any(),
  },
  handler: async (ctx, args) => {
    // Create permission request record
    await ctx.db.insert("permissionRequests", {
      chatId: args.chatId,
      messageId: args.messageId,
      requestId: args.requestId,
      toolName: args.toolName,
      toolInput: args.toolInput,
      status: "pending",
      createdAt: Date.now(),
    });

    // Update stream status
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (stream) {
      await ctx.db.patch(stream._id, {
        status: "awaiting_permission",
        updatedAt: Date.now(),
      });
    }
  },
});

/**
 * Get permission request status (for agent polling)
 */
export const getPermissionStatus = internalQuery({
  args: {
    requestId: v.string(),
  },
  handler: async (ctx, args) => {
    const request = await ctx.db
      .query("permissionRequests")
      .withIndex("by_request_id", (q) => q.eq("requestId", args.requestId))
      .first();

    if (!request) {
      return { status: "not_found" as const };
    }

    return {
      status: request.status,
      message: request.denialMessage,
    };
  },
});
