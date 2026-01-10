import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation } from "@tanstack/react-query";
import { api } from "convex/_generated/api";
import type { Doc, Id } from "convex/_generated/dataModel";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { MachineStatus } from "./MachineStatus";
import { StreamingMessage } from "./StreamingMessage";
import { PermissionModal } from "./PermissionModal";

interface ChatViewProps {
  chat: Doc<"chats">;
  machine: Doc<"machines"> | null;
  streamingState: Doc<"chatStreams"> | null;
  pendingPermission: Doc<"permissionRequests"> | null;
}

export function ChatView({
  chat,
  machine,
  streamingState,
  pendingPermission,
}: ChatViewProps) {
  const sendMessageMutation = useMutation({
    mutationFn: useConvexMutation(api.chats.sendMessage),
  });

  const isReady = machine?.state === "started" && !!machine.privateIp;
  const isStreaming = streamingState?.status === "streaming";
  const isAwaitingPermission = streamingState?.status === "awaiting_permission";

  const handleSend = (content: string) => {
    if (!isReady) return;
    sendMessageMutation.mutate({
      chatId: chat._id,
      content,
    });
  };

  return (
    <div className="flex h-full flex-col" data-testid="chat-view">
      <ChatHeader title={chat.title ?? "New Chat"} chatId={chat._id} />

      <MessageList messages={chat.messages}>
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
          chatId={chat._id}
        />
      )}
    </div>
  );
}
