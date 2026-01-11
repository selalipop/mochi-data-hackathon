/**
 * Dashboard Publishing MCP Tool
 *
 * Converts Jupyter notebooks to marimo dashboards and publishes them
 * to the dynamic dashboards directory where marimo will serve them.
 */

import { tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod/v4";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { CallbackSender } from "./callback-sender.ts";

// Configuration from environment
const DASHBOARDS_DIR = process.env.DASHBOARDS_DIR || "/home/user/dashboards";

/**
 * Callback context for the dashboard tool to send notifications.
 */
export interface DashboardCallbackContext {
  sender: CallbackSender;
  messageId: string;
}

// Module-level callback context getter
let getCallbackContext: (() => DashboardCallbackContext | null) | null = null;

/**
 * Set the callback context getter function.
 * Called by sdk-client before query execution.
 */
export function setDashboardCallbackContextGetter(
  getter: () => DashboardCallbackContext | null
): void {
  getCallbackContext = getter;
}

// Input schema for the tool
const PublishNotebookInputSchema = {
  notebookPath: z
    .string()
    .describe("Absolute path to the Jupyter notebook (.ipynb) to convert"),
  dashboardName: z
    .string()
    .describe(
      "URL-friendly name for the dashboard (e.g., 'sales-report'). " +
        "This will be accessible at /dashboard/{dashboardName}. " +
        "Use only lowercase letters, numbers, hyphens, and underscores."
    ),
};

/**
 * Run the marimo convert command to convert a Jupyter notebook to a marimo notebook.
 */
async function runMarimoConvert(
  notebookPath: string,
  outputPath: string
): Promise<{ success: boolean; error?: string }> {
  return new Promise((resolve) => {
    const proc = spawn("marimo", ["convert", notebookPath, "-o", outputPath], {
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderr = "";
    proc.stderr?.on("data", (data) => {
      stderr += data.toString();
    });

    let stdout = "";
    proc.stdout?.on("data", (data) => {
      stdout += data.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        resolve({ success: true });
      } else {
        resolve({
          success: false,
          error: stderr || stdout || `Exit code: ${code}`,
        });
      }
    });

    proc.on("error", (err) => {
      resolve({ success: false, error: err.message });
    });
  });
}

/**
 * Create the PublishNotebookAsDashboard tool handler.
 */
function createPublishNotebookHandler() {
  return async (args: { notebookPath: string; dashboardName: string }) => {
    const { notebookPath, dashboardName } = args;

    // Validate notebook exists
    const resolvedNotebookPath = resolve(notebookPath);
    if (!existsSync(resolvedNotebookPath)) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: `Notebook not found: ${resolvedNotebookPath}`,
            }),
          },
        ],
        isError: true,
      };
    }

    // Validate notebook is .ipynb
    if (!resolvedNotebookPath.endsWith(".ipynb")) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: "File must be a Jupyter notebook (.ipynb)",
            }),
          },
        ],
        isError: true,
      };
    }

    // Validate dashboard name (URL-friendly)
    if (!/^[a-z0-9_-]+$/.test(dashboardName)) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error:
                "Dashboard name must contain only lowercase letters, numbers, hyphens, and underscores",
            }),
          },
        ],
        isError: true,
      };
    }

    // Output path in dashboards directory
    const outputPath = join(DASHBOARDS_DIR, `${dashboardName}.py`);

    // Run marimo convert
    const result = await runMarimoConvert(resolvedNotebookPath, outputPath);

    // Get callback context to notify backend
    const context = getCallbackContext?.();

    if (result.success) {
      // Notify backend of successful dashboard creation
      if (context) {
        context.sender.sendDashboardCreated(
          context.messageId,
          dashboardName,
          resolvedNotebookPath
        );
      }

      const dashboardUrl = `/dashboard/${dashboardName}`;
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: true,
              dashboardUrl,
              dashboardPath: outputPath,
              message: `Dashboard published successfully! Access it at: ${dashboardUrl}`,
            }),
          },
        ],
      };
    } else {
      // Notify backend of failed dashboard creation
      if (context) {
        context.sender.sendDashboardError(
          context.messageId,
          dashboardName,
          resolvedNotebookPath,
          result.error || "Unknown error"
        );
      }

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              success: false,
              error: `Failed to convert notebook: ${result.error}`,
            }),
          },
        ],
        isError: true,
      };
    }
  };
}

// Create the tool
const publishNotebookTool = tool(
  "PublishNotebookAsDashboard",
  `Converts a Jupyter notebook (.ipynb) to a marimo dashboard and publishes it.
The dashboard will be immediately accessible at /dashboard/{dashboardName}.
The marimo server auto-updates when new dashboards are added.

Use this tool when:
- The user wants to create an interactive dashboard from their analysis
- The user asks to publish or share a notebook as a dashboard
- The user wants to visualize data analysis results in an interactive way

Example:
- After creating a data analysis notebook at /home/user/notebooks/sales_analysis.ipynb
- Call: PublishNotebookAsDashboard(notebookPath="/home/user/notebooks/sales_analysis.ipynb", dashboardName="sales-report")
- The dashboard will be accessible at /dashboard/sales-report`,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  PublishNotebookInputSchema as any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  createPublishNotebookHandler() as any
);

/**
 * Create the Dashboard MCP server.
 */
export const dashboardMcpServer = createSdkMcpServer({
  name: "dashboard-tools",
  version: "1.0.0",
  tools: [publishNotebookTool],
});
