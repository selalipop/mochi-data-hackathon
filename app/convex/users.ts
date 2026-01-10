import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/**
 * Get or create a user by their external auth ID
 */
export const getOrCreate = mutation({
  args: {
    externalId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_external_id", (q) => q.eq("externalId", args.externalId))
      .unique();

    if (existing) {
      // Update user info if changed
      if (
        args.email !== existing.email ||
        args.name !== existing.name ||
        args.avatarUrl !== existing.avatarUrl
      ) {
        await ctx.db.patch(existing._id, {
          email: args.email,
          name: args.name,
          avatarUrl: args.avatarUrl,
          updatedAt: Date.now(),
        });
      }
      return existing._id;
    }

    const now = Date.now();
    return await ctx.db.insert("users", {
      externalId: args.externalId,
      ...(args.email !== undefined ? { email: args.email } : {}),
      ...(args.name !== undefined ? { name: args.name } : {}),
      ...(args.avatarUrl !== undefined ? { avatarUrl: args.avatarUrl } : {}),
      createdAt: now,
      updatedAt: now,
    });
  },
});

/**
 * Get a user by their external auth ID
 */
export const getByExternalId = query({
  args: { externalId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_external_id", (q) => q.eq("externalId", args.externalId))
      .unique();
  },
});

/**
 * Get a user by their Convex ID
 */
export const get = query({
  args: { id: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});
