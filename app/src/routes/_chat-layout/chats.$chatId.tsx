import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@heroui/react";
import { api } from "convex/_generated/api";
import type { Doc, Id } from "convex/_generated/dataModel";
import { ChatView } from "@/ui/chat/ChatView";

export const Route = createFileRoute("/_chat-layout/chats/$chatId")({
  component: ChatPage,
});

function ChatPage() {
  const { chatId } = Route.useParams();
  const typedChatId = chatId as Id<"chats">;

  // Query the chat
  const chatQuery = useQuery(convexQuery(api.chats.get, { id: typedChatId }));

  // Query the machine status
  const machineQuery = useQuery(convexQuery(api.machines.getByChat, { chatId: typedChatId }));

  // Query the streaming state
  const streamingQuery = useQuery(convexQuery(api.chats.getStreamingState, { chatId: typedChatId }));

  // Query pending permission requests
  const permissionQuery = useQuery(convexQuery(api.permissions.getPending, { chatId: typedChatId }));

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
      chat={chatQuery.data as Doc<"chats">}
      machine={(machineQuery.data as Doc<"machines"> | undefined) ?? null}
      streamingState={(streamingQuery.data as Doc<"chatStreams"> | undefined) ?? null}
      pendingPermission={(permissionQuery.data as Doc<"permissionRequests"> | undefined) ?? null}
    />
  );
}
