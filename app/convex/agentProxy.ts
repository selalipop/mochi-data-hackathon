import { v } from "convex/values";
import { internalAction } from "./_generated/server";

/**
 * Send a message to the agent via HTTP
 * The agent will stream responses back via HTTP callbacks to our endpoints
 */
export const sendToAgent = internalAction({
  args: {
    chatId: v.id("chats"),
    messageId: v.string(),
    content: v.string(),
    flyMachineId: v.string(),
    flyAppName: v.string(),
    authToken: v.string(),
    sessionId: v.optional(v.string()),
  },
  handler: async (_ctx, args) => {
    const convexUrl = process.env.CONVEX_SITE_URL;

    if (!convexUrl) {
      console.error("[AgentProxy] CONVEX_SITE_URL not set");
      throw new Error("CONVEX_SITE_URL environment variable is required");
    }

    const agentUrl = `https://${args.flyAppName}.fly.dev/query`;
    console.log(`[AgentProxy] Sending query to agent at ${agentUrl} (machine: ${args.flyMachineId})`);

    try {
      const response = await fetch(agentUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "fly-force-instance-id": args.flyMachineId,
        },
        body: JSON.stringify({
          content: args.content,
          messageId: args.messageId,
          callbackUrl: convexUrl,
          authToken: args.authToken,
          sessionId: args.sessionId,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[AgentProxy] Agent returned error: ${response.status} - ${errorText}`);
        throw new Error(`Agent error: ${response.status}`);
      }

      const result = await response.json();
      console.log(`[AgentProxy] Query accepted:`, result);
    } catch (error) {
      console.error(`[AgentProxy] Failed to send query to agent:`, error);
      throw error;
    }
  },
});
