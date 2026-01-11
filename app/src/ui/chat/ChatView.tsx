import { useMutation } from "@tanstack/react-query";
import { orpc } from "@/lib/orpc/query";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { MachineStatus } from "./MachineStatus";
import { PermissionModal } from "./PermissionModal";
import { DashboardList } from "./DashboardList";
import type { Message, PermissionState, Dashboard } from "@/lib/chat/useChatStream";

interface Chat {
  id: string;
  title?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface Machine {
  id: string;
  state: string;
  flyMachineId?: string | null;
  flyAppName?: string | null;
  errorMessage?: string | null;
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
  dashboards: Dashboard[];
  machine: Machine | null;
  isStreaming: boolean;
  pendingPermission: PermissionRequest | PermissionState | null;
}

export function ChatView({
  chat,
  messages,
  dashboards,
  machine,
  isStreaming,
  pendingPermission,
}: ChatViewProps) {
  const sendMessageMutation = useMutation({
    ...orpc.chat.sendMessage.mutationOptions(),
  });

  const isReady = machine?.state === "started";

  const handleSend = (content: string) => {
    if (!isReady) return;
    sendMessageMutation.mutate({
      chatId: chat.id,
      content,
    });
  };

  // Convert PermissionState to PermissionRequest format for the modal
  const permissionForModal = pendingPermission
    ? {
        id: "id" in pendingPermission ? pendingPermission.id : "",
        requestId: pendingPermission.requestId,
        toolName: pendingPermission.toolName,
        toolInput: pendingPermission.toolInput,
        createdAt:
          "createdAt" in pendingPermission
            ? pendingPermission.createdAt
            : new Date(),
      }
    : null;

  return (
    <div className="flex h-full flex-col" data-testid="chat-view">
      <ChatHeader title={chat.title ?? "New Chat"} chatId={chat.id} />

      <MessageList messages={messages} />

      {/* Dashboard list */}
      <DashboardList dashboards={dashboards} flyMachineId={machine?.flyMachineId} />

      {/* Machine status indicator */}
      {machine && machine.state !== "started" && (
        <MachineStatus machine={machine} />
      )}

      <MessageInput
        onSend={handleSend}
        disabled={!isReady || isStreaming}
        isLoading={sendMessageMutation.isPending}
      />

      {/* Permission modal */}
      {permissionForModal && (
        <PermissionModal request={permissionForModal} chatId={chat.id} />
      )}
    </div>
  );
}
