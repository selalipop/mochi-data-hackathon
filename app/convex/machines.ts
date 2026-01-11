// import { v } from "convex/values";
// import {
//   internalAction,
//   internalMutation,
//   internalQuery,
//   mutation,
//   query,
// } from "./_generated/server";
// import { internal } from "./_generated/api";

// /**
//  * Create a machine record in the database (before calling Fly API)
//  */
// export const create = internalMutation({
//   args: {
//     chatId: v.id("chats"),
//     wsAuthToken: v.string(),
//   },
//   returns: v.id("machines"),
//   handler: async (ctx, args) => {
//     const now = Date.now();
//     const flyAppName = process.env.FLY_APP_NAME ?? "mochi-machines";
//     const region = process.env.FLY_REGION ?? "sjc";

//     return await ctx.db.insert("machines", {
//       chatId: args.chatId,
//       flyMachineId: "", // Will be set after Fly API call
//       flyAppName,
//       region,
//       state: "creating",
//       wsAuthToken: args.wsAuthToken,
//       createdAt: now,
//       updatedAt: now,
//     });
//   },
// });

// /**
//  * Update machine record after Fly API response
//  */
// export const updateFromFlyResponse = internalMutation({
//   args: {
//     machineId: v.id("machines"),
//     flyMachineId: v.string(),
//     privateIp: v.optional(v.string()),
//     state: v.union(
//       v.literal("creating"),
//       v.literal("started"),
//       v.literal("stopped"),
//       v.literal("destroyed"),
//       v.literal("error")
//     ),
//     errorMessage: v.optional(v.string()),
//   },
//   handler: async (ctx, args) => {
//     await ctx.db.patch(args.machineId, {
//       flyMachineId: args.flyMachineId,
//       privateIp: args.privateIp,
//       state: args.state,
//       errorMessage: args.errorMessage,
//       updatedAt: Date.now(),
//     });
//   },
// });

// /**
//  * Update agent session ID (called by agent via HTTP callback)
//  */
// export const updateAgentSession = internalMutation({
//   args: {
//     machineId: v.id("machines"),
//     sessionId: v.string(),
//   },
//   handler: async (ctx, args) => {
//     await ctx.db.patch(args.machineId, {
//       agentSessionId: args.sessionId,
//       updatedAt: Date.now(),
//     });
//   },
// });

// /**
//  * Update health check timestamp
//  */
// export const updateHealthCheck = internalMutation({
//   args: {
//     machineId: v.id("machines"),
//     state: v.union(
//       v.literal("started"),
//       v.literal("stopped"),
//       v.literal("error")
//     ),
//   },
//   handler: async (ctx, args) => {
//     await ctx.db.patch(args.machineId, {
//       state: args.state,
//       lastHealthCheck: Date.now(),
//       updatedAt: Date.now(),
//     });
//   },
// });

// /**
//  * Mark machine as destroyed
//  */
// export const destroy = mutation({
//   args: {
//     machineId: v.id("machines"),
//   },
//   handler: async (ctx, args) => {
//     await ctx.db.patch(args.machineId, {
//       state: "destroyed",
//       updatedAt: Date.now(),
//     });
//   },
// });

// /**
//  * Get machine for a chat
//  */
// export const getByChat = query({
//   args: {
//     chatId: v.id("chats"),
//   },
//   handler: async (ctx, args) => {
//     return await ctx.db
//       .query("machines")
//       .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
//       .first();
//   },
// });

// /**
//  * Get machine for a chat (internal query for HTTP callbacks)
//  */
// export const getByChatInternal = internalQuery({
//   args: {
//     chatId: v.id("chats"),
//   },
//   handler: async (ctx, args) => {
//     return await ctx.db
//       .query("machines")
//       .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
//       .first();
//   },
// });

// /**
//  * Get machine by Fly Machine ID
//  */
// export const getByFlyId = query({
//   args: {
//     flyMachineId: v.string(),
//   },
//   handler: async (ctx, args) => {
//     return await ctx.db
//       .query("machines")
//       .withIndex("by_fly_machine", (q) => q.eq("flyMachineId", args.flyMachineId))
//       .first();
//   },
// });

// /**
//  * Create a Fly Machine via the Machines API
//  */
// export const createFlyMachine = internalAction({
//   args: {
//     machineId: v.id("machines"),
//     chatId: v.string(),
//     wsAuthToken: v.string(),
//   },
//   handler: async (ctx, args) => {
//     const flyApiToken = process.env.FLY_API_TOKEN;
//     const flyAppName = process.env.FLY_APP_NAME ?? "mochi-machines";
//     const flyRegion = process.env.FLY_REGION ?? "sjc";
//     const agentImage = process.env.AGENT_IMAGE ?? `registry.fly.io/${flyAppName}/runner:latest`;
//     const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

//     if (!flyApiToken) {
//       await ctx.runMutation(internal.machines.updateFromFlyResponse, {
//         machineId: args.machineId,
//         flyMachineId: "",
//         state: "error",
//         errorMessage: "Missing FLY_API_TOKEN environment variable",
//       });
//       return;
//     }

//     if (!anthropicApiKey) {
//       await ctx.runMutation(internal.machines.updateFromFlyResponse, {
//         machineId: args.machineId,
//         flyMachineId: "",
//         state: "error",
//         errorMessage: "Missing ANTHROPIC_API_KEY environment variable",
//       });
//       return;
//     }

//     const machineConfig = {
//       name: `chat-${args.chatId}`,
//       region: flyRegion,
//       config: {
//         image: agentImage,
//         guest: {
//           cpu_kind: "shared",
//           cpus: 1,
//           memory_mb: 256,
//         },
//         env: {
//           WS_AUTH_TOKEN: args.wsAuthToken,
//           CONVERSATION_ID: args.chatId,
//           ANTHROPIC_API_KEY: anthropicApiKey,
//           PORT: "9000",
//         },
//         services: [
//           {
//             internal_port: 9000,
//             protocol: "tcp",
//             ports: [{ port: 443, handlers: ["tls", "http"] }],
//           },
//         ],
//         checks: {
//           health: {
//             type: "http",
//             port: 9000,
//             path: "/health",
//             interval: "30s",
//             timeout: "5s",
//           },
//         },
//         auto_destroy: true,
//       },
//     };

//     try {
//       const response = await fetch(
//         `https://api.machines.dev/v1/apps/${flyAppName}/machines`,
//         {
//           method: "POST",
//           headers: {
//             Authorization: `Bearer ${flyApiToken}`,
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify(machineConfig),
//         }
//       );

//       if (!response.ok) {
//         const errorText = await response.text();
//         await ctx.runMutation(internal.machines.updateFromFlyResponse, {
//           machineId: args.machineId,
//           flyMachineId: "",
//           state: "error",
//           errorMessage: `Fly API error: ${response.status} ${errorText}`,
//         });
//         return;
//       }

//       const data = await response.json() as {
//         id: string;
//         private_ip?: string;
//         state: string;
//       };

//       await ctx.runMutation(internal.machines.updateFromFlyResponse, {
//         machineId: args.machineId,
//         flyMachineId: data.id,
//         ...(data.private_ip !== undefined ? { privateIp: data.private_ip } : {}),
//         state: "started",
//       });
//     } catch (error) {
//       await ctx.runMutation(internal.machines.updateFromFlyResponse, {
//         machineId: args.machineId,
//         flyMachineId: "",
//         state: "error",
//         errorMessage: error instanceof Error ? error.message : "Unknown error",
//       });
//     }
//   },
// });

// /**
//  * Check machine health via Fly API
//  */
// export const checkMachineHealth = internalAction({
//   args: {
//     machineId: v.id("machines"),
//     flyMachineId: v.string(),
//   },
//   handler: async (ctx, args) => {
//     const flyApiToken = process.env.FLY_API_TOKEN;
//     const flyAppName = process.env.FLY_APP_NAME ?? "mochi-machines";

//     if (!flyApiToken) {
//       return;
//     }

//     try {
//       const response = await fetch(
//         `https://api.machines.dev/v1/apps/${flyAppName}/machines/${args.flyMachineId}`,
//         {
//           method: "GET",
//           headers: {
//             Authorization: `Bearer ${flyApiToken}`,
//           },
//         }
//       );

//       if (!response.ok) {
//         await ctx.runMutation(internal.machines.updateHealthCheck, {
//           machineId: args.machineId,
//           state: "error",
//         });
//         return;
//       }

//       const data = await response.json() as { state: string };
//       const state = data.state === "started" ? "started" : "stopped";

//       await ctx.runMutation(internal.machines.updateHealthCheck, {
//         machineId: args.machineId,
//         state,
//       });
//     } catch {
//       await ctx.runMutation(internal.machines.updateHealthCheck, {
//         machineId: args.machineId,
//         state: "error",
//       });
//     }
//   },
// });

// /**
//  * Stop a Fly Machine
//  */
// export const stopFlyMachine = internalAction({
//   args: {
//     machineId: v.id("machines"),
//     flyMachineId: v.string(),
//   },
//   handler: async (ctx, args) => {
//     const flyApiToken = process.env.FLY_API_TOKEN;
//     const flyAppName = process.env.FLY_APP_NAME ?? "mochi-machines";

//     if (!flyApiToken) {
//       return;
//     }

//     try {
//       await fetch(
//         `https://api.machines.dev/v1/apps/${flyAppName}/machines/${args.flyMachineId}/stop`,
//         {
//           method: "POST",
//           headers: {
//             Authorization: `Bearer ${flyApiToken}`,
//           },
//         }
//       );

//       await ctx.runMutation(internal.machines.updateHealthCheck, {
//         machineId: args.machineId,
//         state: "stopped",
//       });
//     } catch {
//       // Ignore stop errors
//     }
//   },
// });

// /**
//  * Destroy a Fly Machine
//  */
// export const destroyFlyMachine = internalAction({
//   args: {
//     machineId: v.id("machines"),
//     flyMachineId: v.string(),
//   },
//   handler: async (ctx, args) => {
//     const flyApiToken = process.env.FLY_API_TOKEN;
//     const flyAppName = process.env.FLY_APP_NAME ?? "mochi-machines";

//     if (!flyApiToken) {
//       return;
//     }

//     try {
//       await fetch(
//         `https://api.machines.dev/v1/apps/${flyAppName}/machines/${args.flyMachineId}?force=true`,
//         {
//           method: "DELETE",
//           headers: {
//             Authorization: `Bearer ${flyApiToken}`,
//           },
//         }
//       );

//       await ctx.runMutation(internal.machines.updateFromFlyResponse, {
//         machineId: args.machineId,
//         flyMachineId: args.flyMachineId,
//         state: "destroyed",
//       });
//     } catch {
//       // Ignore destroy errors
//     }
//   },
// });
