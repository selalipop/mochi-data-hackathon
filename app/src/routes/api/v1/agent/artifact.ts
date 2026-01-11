import { createFileRoute } from "@tanstack/react-router";
import { ensureConnected } from "@/lib/mongo/connection";
import { Artifact, Machine } from "@/lib/mongo/models";
import { serverLogger } from "@/lib/logger";

const log = serverLogger.child({ module: "agent-artifact" });

interface ArtifactPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  artifactId: string;
  fileName: string;
  displayName?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  contentBase64?: string;
  sourcePath: string;
  status: "created" | "error";
  errorMessage?: string;
}

export const Route = createFileRoute("/api/v1/agent/artifact")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const payload = (await request.json()) as ArtifactPayload;
          log.debug("agent/artifact: Received", {
            chatId: payload.chatId,
            messageId: payload.messageId,
            artifactId: payload.artifactId,
            fileName: payload.fileName,
            status: payload.status,
          });

          await ensureConnected();

          // Validate auth token
          const machine = await Machine.findOne({ chatId: payload.chatId })
            .lean()
            .exec();

          if (!machine || machine.wsAuthToken !== payload.authToken) {
            log.warn("agent/artifact: Unauthorized", { chatId: payload.chatId });
            return new Response("Unauthorized", { status: 401 });
          }

          // Upsert artifact document
          await Artifact.findOneAndUpdate(
            {
              artifactId: payload.artifactId,
            },
            {
              $set: {
                chatId: payload.chatId,
                messageId: payload.messageId,
                fileName: payload.fileName,
                displayName: payload.displayName,
                mimeType: payload.mimeType,
                fileSizeBytes: payload.fileSizeBytes,
                contentBase64: payload.contentBase64,
                sourcePath: payload.sourcePath,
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

          log.info("agent/artifact: Success", {
            chatId: payload.chatId,
            artifactId: payload.artifactId,
            fileName: payload.fileName,
            status: payload.status,
          });

          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (error) {
          log.error("agent/artifact: Error", {
            error: error instanceof Error ? error.message : error,
          });
          console.error("[Agent Artifact] Error:", error);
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
