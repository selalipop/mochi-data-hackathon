import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/**
 * Get pending permission request for a chat
 */
export const getPending = query({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("permissionRequests")
      .withIndex("by_chat_pending", (q) =>
        q.eq("chatId", args.chatId).eq("status", "pending")
      )
      .first();
  },
});

/**
 * Approve a permission request
 */
export const approve = mutation({
  args: { requestId: v.string() },
  handler: async (ctx, args) => {
    const request = await ctx.db
      .query("permissionRequests")
      .withIndex("by_request_id", (q) => q.eq("requestId", args.requestId))
      .first();

    if (!request) {
      throw new Error("Permission request not found");
    }

    if (request.status !== "pending") {
      throw new Error("Permission request already resolved");
    }

    await ctx.db.patch(request._id, {
      status: "approved",
      resolvedAt: Date.now(),
    });

    // Update the stream status back to streaming
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", request.chatId))
      .first();

    if (stream) {
      await ctx.db.patch(stream._id, {
        status: "streaming",
        updatedAt: Date.now(),
      });
    }

    return { approved: true };
  },
});

/**
 * Deny a permission request
 */
export const deny = mutation({
  args: {
    requestId: v.string(),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const request = await ctx.db
      .query("permissionRequests")
      .withIndex("by_request_id", (q) => q.eq("requestId", args.requestId))
      .first();

    if (!request) {
      throw new Error("Permission request not found");
    }

    if (request.status !== "pending") {
      throw new Error("Permission request already resolved");
    }

    await ctx.db.patch(request._id, {
      status: "denied",
      denialMessage: args.message ?? "User denied permission",
      resolvedAt: Date.now(),
    });

    // Update the stream status back to streaming (agent will handle the denial)
    const stream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", request.chatId))
      .first();

    if (stream) {
      await ctx.db.patch(stream._id, {
        status: "streaming",
        updatedAt: Date.now(),
      });
    }

    return { denied: true };
  },
});

/**
 * List all permission requests for a chat
 */
export const listByChat = query({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("permissionRequests")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .order("desc")
      .collect();
  },
});
