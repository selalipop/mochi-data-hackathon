import { useMutation } from "@tanstack/react-query";
import { orpc } from "@/lib/orpc/query";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { MachineStatus } from "./MachineStatus";
import { StreamingMessage } from "./StreamingMessage";
import { PermissionModal } from "./PermissionModal";

interface Chat {
  id: string;
  title?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface Message {
  id: string;
  messageId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
}

interface Machine {
  id: string;
  state: string;
  flyMachineId?: string | null;
  errorMessage?: string | null;
}

interface ToolEvent {
  type: string;
  toolUseId: string;
  toolName: string;
  input?: unknown;
  output?: unknown;
  isError?: boolean;
  timestamp?: Date | number;
}

interface StreamingState {
  id: string;
  messageId: string;
  status: string;
  accumulatedText: string;
  thinkingText?: string | null;
  toolEvents: ToolEvent[];
  c1Blocks?: unknown[];
  errorMessage?: string | null;
  updatedAt: Date;
}

interface PermissionRequest {
  id: string;
  requestId: string;
  toolName: string;
  toolInput: unknown;
  createdAt: Date;
}

interface ChatViewProps {
  chat: Chat;
  messages: Message[];
  machine: Machine | null;
  streamingState: StreamingState | null;
  pendingPermission: PermissionRequest | null;
}

export function ChatView({
  chat,
  messages,
  machine,
  streamingState,
  pendingPermission,
}: ChatViewProps) {
  const sendMessageMutation = useMutation({
    ...orpc.chat.sendMessage.mutationOptions(),
  });

  const isReady = machine?.state === "started";
  const isStreaming = streamingState?.status === "streaming";
  const isAwaitingPermission = streamingState?.status === "awaiting_permission";

  const handleSend = (content: string) => {
    if (!isReady) return;
    sendMessageMutation.mutate({
      chatId: chat.id,
      content,
    });
  };

  // Convert messages to the format MessageList expects
  const formattedMessages = messages.map((msg) => ({
    id: msg.id,
    role: msg.role,
    content: msg.content,
    createdAt: msg.createdAt.getTime(),
  }));

  return (
    <div className="flex h-full flex-col" data-testid="chat-view">
      <ChatHeader title={chat.title ?? "New Chat"} chatId={chat.id} />

      <MessageList messages={formattedMessages}>
        {/* Show streaming message while streaming */}
        {(isStreaming || isAwaitingPermission) && streamingState && (
          <StreamingMessage
            state={streamingState}
            data-streaming={isStreaming ? "true" : "false"}
          />
        )}
      </MessageList>

      {/* Machine status indicator */}
      {machine && machine.state !== "started" && (
        <MachineStatus machine={machine} />
      )}

      <MessageInput
        onSend={handleSend}
        disabled={!isReady || isStreaming || isAwaitingPermission}
        isLoading={sendMessageMutation.isPending}
      />

      {/* Permission modal */}
      {pendingPermission && (
        <PermissionModal
          request={pendingPermission}
          chatId={chat.id}
        />
      )}
    </div>
  );
}
