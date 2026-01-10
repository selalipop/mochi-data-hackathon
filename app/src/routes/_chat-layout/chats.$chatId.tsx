import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@heroui/react";
import { orpc } from "@/lib/orpc/query";
import { ChatView } from "@/ui/chat/ChatView";

export const Route = createFileRoute("/_chat-layout/chats/$chatId")({
  component: ChatPage,
});

function ChatPage() {
  const { chatId } = Route.useParams();

  // Query the chat
  const chatQuery = useQuery(orpc.chat.get.queryOptions({ input: { chatId } }));

  // Query messages
  const messagesQuery = useQuery(orpc.chat.getMessages.queryOptions({ input: { chatId } }));

  // Query the machine status
  const machineQuery = useQuery(orpc.chat.getMachine.queryOptions({ input: { chatId } }));

  // Query the streaming state
  const streamingQuery = useQuery({
    ...orpc.chat.getStreamState.queryOptions({ input: { chatId } }),
    refetchInterval: 1000, // Poll for updates while streaming
  });

  // Query pending permission requests
  const permissionQuery = useQuery(orpc.chat.getPendingPermission.queryOptions({ input: { chatId } }));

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

  return (
    <ChatView
      chat={chatQuery.data}
      messages={messagesQuery.data ?? []}
      machine={machineQuery.data ?? null}
      streamingState={streamingQuery.data ?? null}
      pendingPermission={permissionQuery.data ?? null}
    />
  );
}
