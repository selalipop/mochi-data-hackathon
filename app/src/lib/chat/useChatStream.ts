import { useEffect, useState, useCallback, useRef } from "react";

export interface ToolEvent {
  type: "start" | "result";
  toolUseId: string;
  toolName: string;
  input?: unknown;
  output?: unknown;
  isError?: boolean;
  timestamp: string;
}

export interface StreamState {
  messageId: string;
  status: "idle" | "streaming" | "awaiting_permission" | "complete" | "error";
  accumulatedText: string;
  thinkingText?: string;
  toolEvents: ToolEvent[];
  errorMessage?: string;
}

export interface PermissionState {
  requestId: string;
  toolName: string;
  toolInput: unknown;
  status?: "pending" | "approved" | "denied";
}

interface UseChatStreamOptions {
  chatId: string;
  enabled?: boolean;
  onStreamUpdate?: (stream: StreamState) => void;
  onPermissionRequest?: (permission: PermissionState) => void;
  onError?: (error: string) => void;
}

interface UseChatStreamReturn {
  stream: StreamState | null;
  permission: PermissionState | null;
  isConnected: boolean;
  error: string | null;
  reconnect: () => void;
}

export function useChatStream({
  chatId,
  enabled = true,
  onStreamUpdate,
  onPermissionRequest,
  onError,
}: UseChatStreamOptions): UseChatStreamReturn {
  const [stream, setStream] = useState<StreamState | null>(null);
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
        const data = JSON.parse(event.data);
        if (data.stream) {
          setStream(data.stream);
        }
        if (data.permission) {
          setPermission(data.permission);
        }
      } catch (e) {
        console.error("[useChatStream] Failed to parse init event:", e);
      }
    });

    eventSource.addEventListener("stream", (event) => {
      try {
        const data = JSON.parse(event.data) as StreamState;
        setStream(data);
        onStreamUpdate?.(data);
      } catch (e) {
        console.error("[useChatStream] Failed to parse stream event:", e);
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
  }, [chatId, enabled, cleanup, onStreamUpdate, onPermissionRequest, onError]);

  const reconnect = useCallback(() => {
    reconnectAttemptsRef.current = 0;
    connect();
  }, [connect]);

  useEffect(() => {
    connect();
    return cleanup;
  }, [connect, cleanup]);

  return {
    stream,
    permission,
    isConnected,
    error,
    reconnect,
  };
}
