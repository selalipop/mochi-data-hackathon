import { useEffect, useState, useCallback, useRef } from "react";

// Content block types matching the SDK
export interface TextBlock {
  type: "text";
  text: string;
}

export interface ThinkingBlock {
  type: "thinking";
  thinking: string;
}

export interface ToolUseBlock {
  type: "tool_use";
  id: string;
  name: string;
  input: unknown;
}

export interface ToolResultBlock {
  type: "tool_result";
  tool_use_id: string;
  content: unknown;
  is_error?: boolean;
}

export interface C1Block {
  type: "c1";
  blockId: string;
  prompt?: string;
  dsl: string;
  isPending: boolean;
  isError?: boolean;
}

export type ContentBlock =
  | TextBlock
  | ThinkingBlock
  | ToolUseBlock
  | ToolResultBlock
  | C1Block;

// Message types
export interface BaseMessage {
  id: string;
  messageId: string;
  role: "user" | "assistant";
  createdAt: string;
}

export interface UserMessage extends BaseMessage {
  role: "user";
  content: string;
}

export interface AssistantMessage extends BaseMessage {
  role: "assistant";
  status: "streaming" | "complete" | "error";
  blocks: ContentBlock[];
  sessionId?: string;
  costUsd?: number;
  errorMessage?: string;
}

export type Message = UserMessage | AssistantMessage;

export interface PermissionState {
  requestId: string;
  toolName: string;
  toolInput: unknown;
  status?: "pending" | "approved" | "denied";
}

interface UseChatStreamOptions {
  chatId: string;
  enabled?: boolean;
  onMessageUpdate?: (message: AssistantMessage) => void;
  onPermissionRequest?: (permission: PermissionState) => void;
  onError?: (error: string) => void;
}

interface UseChatStreamReturn {
  messages: Message[];
  permission: PermissionState | null;
  isConnected: boolean;
  error: string | null;
  reconnect: () => void;
  /** Whether any assistant message is currently streaming */
  isStreaming: boolean;
}

export function useChatStream({
  chatId,
  enabled = true,
  onMessageUpdate,
  onPermissionRequest,
  onError,
}: UseChatStreamOptions): UseChatStreamReturn {
  const [messages, setMessages] = useState<Message[]>([]);
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const reconnectAttemptsRef = useRef(0);

  const cleanup = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  const connect = useCallback(() => {
    if (!enabled || !chatId) return;

    cleanup();

    const url = `/api/v1/chat/${chatId}/stream`;
    const eventSource = new EventSource(url);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setIsConnected(true);
      setError(null);
      reconnectAttemptsRef.current = 0;
    };

    eventSource.addEventListener("init", (event) => {
      try {
        const data = JSON.parse(event.data) as {
          messages: Message[];
          permission: PermissionState | null;
        };
        setMessages(data.messages ?? []);
        if (data.permission) {
          setPermission(data.permission);
        }
      } catch (e) {
        console.error("[useChatStream] Failed to parse init event:", e);
      }
    });

    eventSource.addEventListener("message", (event) => {
      try {
        const updatedMessage = JSON.parse(event.data) as AssistantMessage;
        setMessages((prev) => {
          const idx = prev.findIndex(
            (m) => m.messageId === updatedMessage.messageId
          );
          if (idx >= 0) {
            // Update existing message
            const newMessages = [...prev];
            newMessages[idx] = updatedMessage;
            return newMessages;
          } else {
            // New message (shouldn't happen often, but handle it)
            return [...prev, updatedMessage];
          }
        });
        onMessageUpdate?.(updatedMessage);
      } catch (e) {
        console.error("[useChatStream] Failed to parse message event:", e);
      }
    });

    eventSource.addEventListener("permission", (event) => {
      try {
        const data = JSON.parse(event.data) as PermissionState;
        if (data.status === "pending") {
          setPermission(data);
          onPermissionRequest?.(data);
        } else {
          // Permission resolved
          setPermission(null);
        }
      } catch (e) {
        console.error("[useChatStream] Failed to parse permission event:", e);
      }
    });

    eventSource.addEventListener("error", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data);
        setError(data.error);
        onError?.(data.error);
      } catch {
        // Not a data error, just a connection error
      }
    });

    eventSource.onerror = () => {
      setIsConnected(false);

      // Attempt to reconnect with exponential backoff
      const attempts = reconnectAttemptsRef.current;
      if (attempts < 5) {
        const delay = Math.min(1000 * Math.pow(2, attempts), 30000);
        reconnectAttemptsRef.current = attempts + 1;

        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, delay);
      } else {
        setError("Connection lost. Please refresh the page.");
      }
    };
  }, [chatId, enabled, cleanup, onMessageUpdate, onPermissionRequest, onError]);

  const reconnect = useCallback(() => {
    reconnectAttemptsRef.current = 0;
    connect();
  }, [connect]);

  useEffect(() => {
    connect();
    return cleanup;
  }, [connect, cleanup]);

  // Derived state: is any assistant message streaming?
  const isStreaming = messages.some(
    (m) => m.role === "assistant" && m.status === "streaming"
  );

  return {
    messages,
    permission,
    isConnected,
    error,
    reconnect,
    isStreaming,
  };
}
