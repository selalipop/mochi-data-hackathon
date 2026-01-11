/**
 * Environment Configuration
 *
 * Loads and validates environment variables for the Go-Between service.
 */

export interface Config {
  // Server
  port: number;
  wsAuthToken: string;
  conversationId: string;

  // Anthropic API
  anthropicApiKey: string;

  // Paths
  workspaceDir: string;
  notebooksDir: string;
  dashboardsDir: string;
  dataDir: string;

  // Agent configuration
  allowedTools: string[];
  model?: string;

  // C1 (Thesys GenUI) configuration
  c1Enabled: boolean;
  c1ApiKey?: string;
  c1Model: string;
}

export function loadConfig(): Config {
  const wsAuthToken = process.env.WS_AUTH_TOKEN;
  const conversationId = process.env.CONVERSATION_ID;
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

  // Validate required environment variables
  if (!wsAuthToken) {
    throw new Error("WS_AUTH_TOKEN environment variable is required");
  }
  if (!conversationId) {
    throw new Error("CONVERSATION_ID environment variable is required");
  }
  if (!anthropicApiKey) {
    throw new Error("ANTHROPIC_API_KEY environment variable is required");
  }

  const allowedToolsStr =
    process.env.ALLOWED_TOOLS || "Read,Write,Bash,Glob,Grep";

  // C1 configuration (optional - enabled if API key is provided)
  const c1ApiKey = process.env.THESYS_API_KEY;
  const c1Enabled = !!c1ApiKey;

  return {
    port: Number(process.env.PORT) || 9000,
    wsAuthToken,
    conversationId,
    anthropicApiKey,
    workspaceDir: process.env.WORKSPACE_DIR || "/home/user/workspace",
    notebooksDir: process.env.NOTEBOOKS_DIR || "/home/user/notebooks",
    dashboardsDir: process.env.DASHBOARDS_DIR || "/home/user/dashboards",
    dataDir: process.env.DATA_DIR || "/home/user/data",
    allowedTools: allowedToolsStr.split(",").map((t) => t.trim()),
    model: process.env.MODEL || undefined,
    c1Enabled,
    c1ApiKey,
    c1Model: process.env.THESYS_MODEL || "c1-nightly",
  };
}
