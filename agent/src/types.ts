/**
 * Go-Between Service Type Definitions
 *
 * Types for HTTP protocol between Backend and Agent,
 * plus internal state management types.
 */

// ============================================
// Internal State Types
// ============================================

export interface SessionState {
  sessionId: string | null;
  conversationId: string;
  isProcessing: boolean;
  currentMessageId: string | null;
}

export interface AgentConfig {
  workspaceDir: string;
  notebooksDir: string;
  dashboardsDir: string;
  dataDir: string;
  allowedTools: string[];
  model?: string;
}

// ============================================
// HTTP Query Types (for Backend -> Agent communication)
// ============================================

/**
 * HTTP request body for POST /query
 * Backend sends this to trigger agent processing
 */
export interface HttpQueryRequest {
  content: string;
  messageId: string;
  callbackUrl: string; // Base URL for backend HTTP routes
  authToken: string; // Token to authenticate callbacks
  sessionId?: string; // For resuming sessions
}

/**
 * Callback payload types sent to Backend
 * Block-aware: includes blockIndex to identify which block to update
 * Uses full text + seq instead of deltas for ordering robustness
 */
export interface StreamCallbackPayload {
  chatId: string;
  messageId: string;
  authToken: string;

  // Block identification
  blockIndex: number;
  blockType: "text" | "thinking" | "tool_use" | "tool_result";

  // Sequence number for ordering (per block)
  // Backend should only accept updates where seq > maxSeqSeen
  seq: number;

  // For text/thinking: full accumulated text (not delta)
  fullText?: string;

  // For tool_use: full block data
  toolUseId?: string;
  toolName?: string;
  toolInput?: unknown;

  // For tool_result: result data
  toolOutput?: unknown;
  isError?: boolean;
}

export interface PermissionCallbackPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  requestId: string;
  toolName: string;
  toolInput: unknown;
}

export interface CompleteCallbackPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  sessionId: string;
  numTurns: number;
  durationMs: number;
  costUsd?: number;
}

export interface ErrorCallbackPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  error: string;
  fatal: boolean;
}

export interface C1CallbackPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  type: "c1_start" | "c1_chunk" | "c1_complete" | "c1_error";
  blockId: string;
  prompt?: string;
  chunk?: string;
  fullDsl?: string;
  error?: string;
}

export interface DashboardCallbackPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  name: string;
  displayName?: string;
  notebookPath: string;
  status: "created" | "error";
  errorMessage?: string;
}

export interface ArtifactCallbackPayload {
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

// ============================================
// Event Translator Types (internal use)
// ============================================

export interface TextEvent {
  type: "text";
  block_index: number;
  seq: number;
  content: string;
  message_id: string;
}

export interface ThinkingEvent {
  type: "thinking";
  block_index: number;
  seq: number;
  content: string;
  message_id: string;
}

export interface ToolStartEvent {
  type: "tool_start";
  block_index: number;
  seq: number;
  tool_use_id: string;
  tool: string;
  input: Record<string, unknown>;
  message_id: string;
}

export interface ToolResultEvent {
  type: "tool_result";
  block_index: number;
  seq: number;
  tool_use_id: string;
  output: unknown;
  is_error: boolean;
  message_id: string;
}

export interface NotebookReadyEvent {
  type: "notebook_ready";
  path: string;
  filename: string;
  message_id: string;
}

export interface TurnCompleteEvent {
  type: "turn_complete";
  session_id: string;
  num_turns: number;
  duration_ms: number;
  cost_usd?: number;
  message_id: string;
}

export type ErrorCode =
  | "NOT_CONNECTED"
  | "SESSION_NOT_FOUND"
  | "SDK_ERROR"
  | "SNAPSHOT_FAILED"
  | "INVALID_COMMAND"
  | "ALREADY_PROCESSING";

export interface ErrorEvent {
  type: "error";
  code: ErrorCode;
  message: string;
  fatal: boolean;
  message_id?: string;
}

export type TranslatedEvent =
  | TextEvent
  | ThinkingEvent
  | ToolStartEvent
  | ToolResultEvent
  | NotebookReadyEvent
  | TurnCompleteEvent
  | ErrorEvent;
