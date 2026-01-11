import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@heroui/react";
import { orpc } from "@/lib/orpc/query";
import { ChatView } from "@/ui/chat/ChatView";
import { useChatStream } from "@/lib/chat/useChatStream";

export const Route = createFileRoute("/_chat-layout/chats/$chatId")({
  component: ChatPage,
});

function ChatPage() {
  const { chatId } = Route.useParams();

  // Query the chat metadata
  const chatQuery = useQuery(
    orpc.chat.get.queryOptions({ input: { chatId } })
  );

  // Query the machine status
  const machineQuery = useQuery(
    orpc.chat.getMachine.queryOptions({ input: { chatId } })
  );

  // Use SSE for real-time message updates
  const { messages, permission, dashboards, isStreaming, isConnected, error } =
    useChatStream({
      chatId,
      enabled: !!chatQuery.data, // Only connect after chat is loaded
    });

  if (chatQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (chatQuery.error) {
    return (
      <div className="flex h-full items-center justify-center px-4">
        <div className="text-center">
          <p className="text-danger">Failed to load chat</p>
          <p className="mt-2 text-sm text-muted">{chatQuery.error.message}</p>
        </div>
      </div>
    );
  }

  if (!chatQuery.data) {
    return (
      <div className="flex h-full items-center justify-center px-4">
        <div className="text-center">
          <p className="text-danger">Chat not found</p>
        </div>
      </div>
    );
  }

  // Show SSE connection error if any
  if (error && !isConnected) {
    return (
      <div className="flex h-full items-center justify-center px-4">
        <div className="text-center">
          <p className="text-danger">Connection error</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <ChatView
      chat={chatQuery.data}
      messages={messages}
      dashboards={dashboards}
      machine={machineQuery.data ?? null}
      isStreaming={isStreaming}
      pendingPermission={permission}
    />
  );
}
