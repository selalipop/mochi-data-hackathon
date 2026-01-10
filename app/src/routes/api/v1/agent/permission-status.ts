import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import { Machine, PermissionRequest } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-permission-status" });

export const Route = createFileRoute("/api/v1/agent/permission-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const requestId = url.searchParams.get("requestId");
          const authToken = url.searchParams.get("authToken");

          log.debug("agent/permission-status: Checking", { requestId });

          if (!requestId || !authToken) {
            log.warn("agent/permission-status: Missing params", { hasRequestId: !!requestId, hasAuthToken: !!authToken });
            return new Response(
              JSON.stringify({ error: "Missing requestId or authToken" }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          await ensureConnected();

          // Find the permission request
          const permRequest = await PermissionRequest.findOne({ requestId })
            .lean()
            .exec();

          if (!permRequest) {
            log.warn("agent/permission-status: Request not found", { requestId });
            return new Response(
              JSON.stringify({ error: "Permission request not found" }),
              { status: 404, headers: { "Content-Type": "application/json" } }
            );
          }

          // Validate auth token via the machine
          const machine = await Machine.findOne({ chatId: permRequest.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== authToken) {
            log.warn("agent/permission-status: Unauthorized", { requestId });
            return new Response("Unauthorized", { status: 401 });
          }

          log.debug("agent/permission-status: Returning status", { requestId, status: permRequest.status });
          return new Response(
            JSON.stringify({
              status: permRequest.status,
              message: permRequest.denialMessage,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        } catch (error) {
          log.error("agent/permission-status: Error", { error: error instanceof Error ? error.message : error });
          console.error("[Agent Permission Status] Error:", error);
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
