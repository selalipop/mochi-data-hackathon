import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import {
  ChatStream,
  Machine,
  PermissionRequest,
  StreamStatus,
  PermissionStatus,
} from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-permission" });

interface PermissionPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  requestId: string;
  toolName: string;
  toolInput: unknown;
}

export const Route = createFileRoute("/api/v1/agent/permission")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const payload = (await request.json()) as PermissionPayload;
          log.info("agent/permission: Received permission request", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            requestId: payload.requestId,
            toolName: payload.toolName,
          });

          await ensureConnected();

          // Validate auth token
          const machine = await Machine.findOne({ chatId: payload.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== payload.authToken) {
            log.warn("agent/permission: Unauthorized", { chatId: payload.chatId });
            return new Response("Unauthorized", { status: 401 });
          }

          // Create permission request
          await PermissionRequest.create({
            chatId: payload.chatId,
            messageId: payload.messageId,
            requestId: payload.requestId,
            toolName: payload.toolName,
            toolInput: payload.toolInput,
            status: PermissionStatus.PENDING,
          });
          log.debug("agent/permission: Permission request created", { requestId: payload.requestId });

          // Update stream status to awaiting permission
          await ChatStream.findOneAndUpdate(
            { chatId: payload.chatId, messageId: payload.messageId },
            {
              status: StreamStatus.AWAITING_PERMISSION,
              updatedAt: new Date(),
            }
          );
          log.info("agent/permission: Stream status updated to awaiting_permission", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            requestId: payload.requestId,
            toolName: payload.toolName,
          });

          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/permission: Error", { error: error instanceof Error ? error.message : error });
          console.error("[Agent Permission] Error:", error);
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
