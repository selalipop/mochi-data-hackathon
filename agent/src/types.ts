/**
 * Go-Between Service Type Definitions
 *
 * Types for the WebSocket protocol between Backend and Go-Between,
 * plus internal state management types.
 */

// ============================================
// Inbound Commands (Backend -> Go-Between)
// ============================================

export interface ConnectCommand {
  type: "connect";
  session_id?: string; // Omit or null for new session
  conversation_id: string; // Backend's identifier for this conversation
}

export interface QueryCommand {
  type: "query";
  content: string;
  message_id: string; // Backend's identifier for this message
}

export interface InterruptCommand {
  type: "interrupt";
}

export interface SnapshotCommand {
  type: "snapshot";
  upload_url: string; // Pre-signed URL for PUT
}

export type InboundCommand =
  | ConnectCommand
  | QueryCommand
  | InterruptCommand
  | SnapshotCommand;

// ============================================
// Outbound Events (Go-Between -> Backend)
// ============================================

export interface ConnectedEvent {
  type: "connected";
  session_id: string | null; // null if new session (will be set on first turn_complete)
}

export interface TextEvent {
  type: "text";
  content: string;
  message_id: string; // Echo back for correlation
}

export interface ThinkingEvent {
  type: "thinking";
  content: string;
  message_id: string;
}

export interface ToolStartEvent {
  type: "tool_start";
  tool_use_id: string;
  tool: string; // "Read", "Write", "Bash", etc.
  input: Record<string, unknown>;
  message_id: string;
}

export interface ToolResultEvent {
  type: "tool_result";
  tool_use_id: string;
  output: unknown;
  is_error: boolean;
  message_id: string;
}

export interface NotebookReadyEvent {
  type: "notebook_ready";
  path: string; // Full file path
  filename: string; // e.g., "analysis.py"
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
  fatal: boolean; // If true, connection should be closed
  message_id?: string; // Present if error relates to a specific query
}

export interface SnapshotCompleteEvent {
  type: "snapshot_complete";
  session_id: string;
}

export type OutboundEvent =
  | ConnectedEvent
  | TextEvent
  | ThinkingEvent
  | ToolStartEvent
  | ToolResultEvent
  | NotebookReadyEvent
  | TurnCompleteEvent
  | ErrorEvent
  | SnapshotCompleteEvent;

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
  dataDir: string;
  allowedTools: string[];
  model?: string;
}

// ============================================
// WebSocket Data (attached to Bun WebSocket)
// ============================================

export interface WebSocketData {
  conversationId: string;
}

// ============================================
// HTTP Query Types (for Convex -> Agent communication)
// ============================================

/**
 * HTTP request body for POST /query
 * Convex sends this to trigger agent processing
 */
export interface HttpQueryRequest {
  content: string;
  messageId: string;
  callbackUrl: string; // Base URL for Convex HTTP routes
  authToken: string; // Token to authenticate callbacks
  sessionId?: string; // For resuming sessions
}

/**
 * Callback payload types sent to Convex
 */
export interface StreamCallbackPayload {
  chatId: string;
  messageId: string;
  authToken: string;
  type: "text" | "thinking" | "tool_start" | "tool_result";
  content?: string;
  toolUseId?: string;
  toolName?: string;
  toolInput?: unknown;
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
