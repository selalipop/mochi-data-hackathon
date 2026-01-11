import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import { Dashboard, Machine } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-dashboard" });

interface DashboardPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  name: string;
  displayName?: string;
  notebookPath: string;
  status: "created" | "error";
  errorMessage?: string;
}

export const Route = createFileRoute("/api/v1/agent/dashboard")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const payload = (await request.json()) as DashboardPayload;
          log.debug("agent/dashboard: Received", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            name: payload.name,
            status: payload.status,
          });

          await ensureConnected();

          // Validate auth token
          const machine = await Machine.findOne({ chatId: payload.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== payload.authToken) {
            log.warn("agent/dashboard: Unauthorized", { chatId: payload.chatId });
            return new Response("Unauthorized", { status: 401 });
          }

          // Upsert dashboard document
          await Dashboard.findOneAndUpdate(
            {
              chatId: payload.chatId,
              name: payload.name,
            },
            {
              $set: {
                messageId: payload.messageId,
                displayName: payload.displayName,
                notebookPath: payload.notebookPath,
                status: payload.status,
                errorMessage: payload.errorMessage,
                updatedAt: new Date(),
              },
              $setOnInsert: {
                createdAt: new Date(),
              },
            },
            { upsert: true, new: true }
          );

          log.info("agent/dashboard: Success", {
            chatId: payload.chatId,
            name: payload.name,
            status: payload.status,
          });

          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/dashboard: Error", {
            error: error instanceof Error ? error.message : error,
          });
          console.error("[Agent Dashboard] Error:", error);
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
