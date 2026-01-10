/**
 * Notebook Detector
 *
 * Detects when a Marimo notebook file is created and emits
 * appropriate events for the backend.
 */

import type { ToolStartEvent, NotebookReadyEvent } from "./types.ts";

export interface NotebookDetectorConfig {
  notebooksDir: string;
}

export class NotebookDetector {
  private notebooksDir: string;

  constructor(config: NotebookDetectorConfig) {
    // Ensure path doesn't have trailing slash for consistent comparison
    this.notebooksDir = config.notebooksDir.replace(/\/$/, "");
  }

  /**
   * Check if a tool_start event represents a notebook being written.
   * Returns a NotebookReadyEvent if so, null otherwise.
   *
   * A notebook is detected when:
   * 1. Tool is "Write"
   * 2. file_path is within NOTEBOOKS_DIR
   * 3. File extension is .py
   */
  checkForNotebook(toolEvent: ToolStartEvent): NotebookReadyEvent | null {
    if (toolEvent.tool !== "Write") {
      return null;
    }

    const input = toolEvent.input as { file_path?: string };
    if (!input.file_path) {
      return null;
    }

    const filePath = input.file_path;

    // Check if file is in notebooks directory
    if (!filePath.startsWith(this.notebooksDir + "/") && filePath !== this.notebooksDir) {
      return null;
    }

    // Check for .py extension
    if (!filePath.endsWith(".py")) {
      return null;
    }

    // Extract filename from path
    const filename = filePath.split("/").pop()!;

    return {
      type: "notebook_ready",
      path: filePath,
      filename: filename,
      message_id: toolEvent.message_id,
    };
  }

  /**
   * Calculate the URL path for accessing a notebook via Marimo.
   * e.g., "analysis.py" -> "/analysis"
   */
  getNotebookUrlPath(filename: string): string {
    const nameWithoutExt = filename.replace(/\.py$/, "");
    return `/${nameWithoutExt}`;
  }
}
