import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";

const messageValidator = v.object({
  id: v.string(),
  role: v.union(v.literal("user"), v.literal("assistant")),
  content: v.string(),
  createdAt: v.number(),
});

/**
 * Generate a secure random token for WebSocket authentication
 */
function generateSecureToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Create a new chat and provision a Fly Machine
 */
export const create = mutation({
  args: {
    userId: v.id("users"),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    // 1. Create the chat
    const chatId = await ctx.db.insert("chats", {
      userId: args.userId,
      ...(args.title !== undefined ? { title: args.title } : {}),
      messages: [],
      createdAt: now,
      updatedAt: now,
    });

    // 2. Generate auth token for the machine
    const wsAuthToken = generateSecureToken();

    // 3. Create machine record (pending state)
    const machineId = await ctx.runMutation(internal.machines.create, {
      chatId,
      wsAuthToken,
    });

    // 4. Schedule Fly Machine creation
    await ctx.scheduler.runAfter(0, internal.machines.createFlyMachine, {
      machineId,
      chatId: chatId.toString(),
      wsAuthToken,
    });

    return chatId;
  },
});

/**
 * Get a chat by ID
 */
export const get = query({
  args: { id: v.id("chats") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

/**
 * List all chats for a user, most recently updated first
 */
export const listByUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("chats")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .collect();
  },
});

/**
 * Add a message to a chat
 */
export const addMessage = mutation({
  args: {
    chatId: v.id("chats"),
    message: messageValidator,
  },
  handler: async (ctx, args) => {
    const chat = await ctx.db.get(args.chatId);
    if (!chat) {
      throw new Error("Chat not found");
    }

    await ctx.db.patch(args.chatId, {
      messages: [...chat.messages, args.message],
      updatedAt: Date.now(),
    });
  },
});

/**
 * Update the title of a chat
 */
export const updateTitle = mutation({
  args: {
    chatId: v.id("chats"),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.chatId, {
      title: args.title,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Delete a chat and its associated machine
 */
export const remove = mutation({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    // Find and destroy the associated machine
    const machine = await ctx.db
      .query("machines")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (machine && machine.flyMachineId && machine.state !== "destroyed") {
      // Schedule machine destruction
      await ctx.scheduler.runAfter(0, internal.machines.destroyFlyMachine, {
        machineId: machine._id,
        flyMachineId: machine.flyMachineId,
      });
    }

    // Delete the chat
    await ctx.db.delete(args.chatId);
  },
});

/**
 * Send a message to a chat - adds user message and triggers agent response
 */
export const sendMessage = mutation({
  args: {
    chatId: v.id("chats"),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const chat = await ctx.db.get(args.chatId);
    if (!chat) throw new Error("Chat not found");

    const machine = await ctx.db
      .query("machines")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (!machine) throw new Error("No machine for chat");
    if (machine.state !== "started") throw new Error("Machine not ready");
    if (!machine.privateIp) throw new Error("Machine has no IP");

    const messageId = crypto.randomUUID();
    const now = Date.now();

    // Add user message to chat
    const userMessage = {
      id: `${messageId}-user`,
      role: "user" as const,
      content: args.content,
      createdAt: now,
    };

    await ctx.db.patch(args.chatId, {
      messages: [...chat.messages, userMessage],
      updatedAt: now,
    });

    // Initialize or reset stream state
    const existingStream = await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();

    if (existingStream) {
      await ctx.db.patch(existingStream._id, {
        messageId,
        status: "streaming",
        accumulatedText: "",
        thinkingText: undefined,
        toolEvents: [],
        errorMessage: undefined,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("chatStreams", {
        chatId: args.chatId,
        messageId,
        status: "streaming",
        accumulatedText: "",
        toolEvents: [],
        updatedAt: now,
      });
    }

    // Schedule the agent proxy action
    await ctx.scheduler.runAfter(0, internal.agentProxy.sendToAgent, {
      chatId: args.chatId,
      messageId,
      content: args.content,
      flyMachineId: machine.flyMachineId,
      flyAppName: machine.flyAppName,
      authToken: machine.wsAuthToken,
      ...(machine.agentSessionId !== undefined ? { sessionId: machine.agentSessionId } : {}),
    });

    return messageId;
  },
});

/**
 * Get the streaming state for a chat
 */
export const getStreamingState = query({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("chatStreams")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .first();
  },
});
