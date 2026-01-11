/**
 * File Artifact MCP Tool
 *
 * Creates downloadable file artifacts from workspace files.
 * Files are read, encoded as base64, and sent to the backend for storage.
 */

import { tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod/v4";
import { existsSync } from "node:fs";
import { resolve, basename, extname } from "node:path";
import type { CallbackSender } from "./callback-sender.ts";

// Configuration
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB limit
const WORKSPACE_DIR = process.env.WORKSPACE_DIR || "/home/user";

/**
 * MIME type mapping by file extension
 */
const MIME_TYPES: Record<string, string> = {
  // Text
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".json": "application/json",
  ".xml": "application/xml",
  ".html": "text/html",
  ".css": "text/css",
  ".md": "text/markdown",

  // Code
  ".js": "application/javascript",
  ".ts": "text/typescript",
  ".py": "text/x-python",
  ".sql": "application/sql",
  ".sh": "application/x-sh",
  ".yaml": "application/x-yaml",
  ".yml": "application/x-yaml",

  // Images
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",

  // Documents
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",

  // Archives
  ".zip": "application/zip",
  ".tar": "application/x-tar",
  ".gz": "application/gzip",
  ".rar": "application/vnd.rar",
  ".7z": "application/x-7z-compressed",

  // Data
  ".parquet": "application/vnd.apache.parquet",
  ".sqlite": "application/vnd.sqlite3",
  ".db": "application/vnd.sqlite3",

  // Notebooks
  ".ipynb": "application/x-ipynb+json",
};

/**
 * Get MIME type from file path
 */
function getMimeType(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || "application/octet-stream";
}

/**
 * Format file size for display
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Callback context for the artifact tool to send notifications.
 */
export interface ArtifactCallbackContext {
  sender: CallbackSender;
  messageId: string;
}

// Module-level callback context getter
let getCallbackContext: (() => ArtifactCallbackContext | null) | null = null;

/**
 * Set the callback context getter function.
 * Called by sdk-client before query execution.
 */
export function setArtifactCallbackContextGetter(
  getter: () => ArtifactCallbackContext | null
): void {
  getCallbackContext = getter;
}

// Input schema for the tool
const CreateFileArtifactInputSchema = {
  filePath: z
    .string()
    .describe("Absolute path to the file in the workspace to create an artifact from"),
  displayName: z
    .string()
    .optional()
    .describe(
      "Optional human-readable name for the artifact. If not provided, the filename will be used."
    ),
};

/**
 * Create the CreateFileArtifact tool handler.
 */
function createArtifactHandler() {
  return async (args: { filePath: string; displayName?: string }) => {
    const { filePath, displayName } = args;

    // Resolve and validate path
    const resolvedPath = resolve(filePath);
    const fileName = basename(resolvedPath);

    // Security: Ensure path is within workspace
    const resolvedWorkspace = resolve(WORKSPACE_DIR);
    if (!resolvedPath.startsWith(resolvedWorkspace)) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: `File path must be within the workspace directory (${WORKSPACE_DIR})`,
            }),
          },
        ],
        isError: true,
      };
    }

    // Check file exists
    if (!existsSync(resolvedPath)) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: `File not found: ${resolvedPath}`,
            }),
          },
        ],
        isError: true,
      };
    }

    // Read file and check size
    const file = Bun.file(resolvedPath);
    const fileSize = file.size;

    if (fileSize > MAX_FILE_SIZE_BYTES) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: `File too large: ${formatFileSize(fileSize)}. Maximum size is ${formatFileSize(MAX_FILE_SIZE_BYTES)}.`,
            }),
          },
        ],
        isError: true,
      };
    }

    // Generate artifact ID
    const artifactId = crypto.randomUUID();

    // Get MIME type
    const mimeType = getMimeType(resolvedPath);

    // Get callback context
    const context = getCallbackContext?.();

    try {
      // Read file content as ArrayBuffer and convert to base64
      const arrayBuffer = await file.arrayBuffer();
      const contentBase64 = Buffer.from(arrayBuffer).toString("base64");

      // Send artifact to backend
      if (context) {
        context.sender.sendArtifactCreated(
          context.messageId,
          artifactId,
          fileName,
          mimeType,
          fileSize,
          contentBase64,
          resolvedPath,
          displayName
        );
      }

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: true,
              artifactId,
              fileName,
              displayName: displayName || fileName,
              mimeType,
              fileSize: formatFileSize(fileSize),
              message: `File artifact created successfully. The user can download "${displayName || fileName}" from the chat interface.`,
            }),
          },
        ],
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error reading file";

      // Notify backend of error
      if (context) {
        context.sender.sendArtifactError(
          context.messageId,
          artifactId,
          fileName,
          resolvedPath,
          errorMessage
        );
      }

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: `Failed to create artifact: ${errorMessage}`,
            }),
          },
        ],
        isError: true,
      };
    }
  };
}

// Create the tool
const createFileArtifactTool = tool(
  "CreateFileArtifact",
  `Creates a downloadable file artifact from a file in the workspace.
The artifact will be available for the user to download from the chat interface.

Use this tool when:
- The user wants to download or export a file
- You've created a file (CSV, JSON, image, etc.) that the user needs
- The user asks to save or export analysis results
- You want to share a generated file with the user

Constraints:
- Maximum file size: 10MB
- File must be within the workspace directory
- Any file type is supported

Example:
- After creating a data export at /home/user/data/export.csv
- Call: CreateFileArtifact(filePath="/home/user/data/export.csv", displayName="Sales Data Export")
- The user will see a download link for "Sales Data Export" in the chat`,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  CreateFileArtifactInputSchema as any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  createArtifactHandler() as any
);

/**
 * Create the Artifact MCP server.
 */
export const artifactMcpServer = createSdkMcpServer({
  name: "artifact-tools",
  version: "1.0.0",
  tools: [createFileArtifactTool],
});
