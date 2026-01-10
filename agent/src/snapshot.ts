/**
 * Snapshot Creator
 *
 * Creates and uploads snapshots of the agent state for persistence.
 * Snapshots include session state, notebooks, and data files.
 */

import { $ } from "bun";
import * as path from "node:path";
import * as os from "node:os";
import * as fs from "node:fs/promises";

export interface SnapshotConfig {
  claudeDir: string; // ~/.claude
  notebooksDir: string;
  dataDir: string;
}

export class SnapshotCreator {
  private config: SnapshotConfig;

  constructor(config: SnapshotConfig) {
    this.config = config;
  }

  /**
   * Create a gzipped tarball snapshot and upload to the provided URL.
   *
   * The snapshot contains:
   * - ~/.claude directory (session state)
   * - notebooks directory (Marimo notebooks)
   * - data directory (user data files)
   */
  async createAndUpload(uploadUrl: string): Promise<void> {
    const tempFile = path.join(os.tmpdir(), `snapshot-${Date.now()}.tar.gz`);

    try {
      // Build tar command arguments
      // We use -C to change directory before adding each path
      const tarArgs: string[] = ["-czf", tempFile];

      // Check which directories exist and add them
      const dirsToInclude: Array<{ base: string; name: string }> = [];

      if (await this.directoryExists(this.config.claudeDir)) {
        dirsToInclude.push({
          base: path.dirname(this.config.claudeDir),
          name: path.basename(this.config.claudeDir),
        });
      }

      if (await this.directoryExists(this.config.notebooksDir)) {
        dirsToInclude.push({
          base: path.dirname(this.config.notebooksDir),
          name: path.basename(this.config.notebooksDir),
        });
      }

      if (await this.directoryExists(this.config.dataDir)) {
        dirsToInclude.push({
          base: path.dirname(this.config.dataDir),
          name: path.basename(this.config.dataDir),
        });
      }

      if (dirsToInclude.length === 0) {
        throw new Error("No directories to snapshot");
      }

      // Build the tar command with all directories
      // tar -czf /tmp/snapshot.tar.gz -C /home/user .claude -C /home/user notebooks -C /home/user data
      for (const dir of dirsToInclude) {
        tarArgs.push("-C", dir.base, dir.name);
      }

      // Execute tar command
      const result = await $`tar ${tarArgs}`.quiet();

      if (result.exitCode !== 0) {
        throw new Error(`tar command failed: ${result.stderr.toString()}`);
      }

      // Read the tarball
      const file = Bun.file(tempFile);
      const exists = await file.exists();

      if (!exists) {
        throw new Error("Failed to create snapshot tarball");
      }

      // Upload to pre-signed URL
      const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "application/gzip",
        },
        body: await file.arrayBuffer(),
      });

      if (!response.ok) {
        throw new Error(
          `Upload failed: ${response.status} ${response.statusText}`
        );
      }
    } finally {
      // Cleanup temp file
      try {
        await fs.unlink(tempFile);
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  /**
   * Check if a directory exists.
   */
  private async directoryExists(dirPath: string): Promise<boolean> {
    try {
      const stat = await fs.stat(dirPath);
      return stat.isDirectory();
    } catch {
      return false;
    }
  }
}
