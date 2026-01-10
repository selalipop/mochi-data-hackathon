import {
  createFileRoute,
  Link,
  Outlet,
  useNavigate,
  useParams,
} from "@tanstack/react-router";
import { convexQuery, useConvexMutation } from "@convex-dev/react-query";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button, Spinner, cn } from "@heroui/react";
import { Plus, MessageSquare, ChevronLeft } from "lucide-react";
import { api } from "convex/_generated/api";
import type { Doc } from "convex/_generated/dataModel";
import { useCurrentUser } from "@/lib/chat/useCurrentUser";

export const Route = createFileRoute("/_chat-layout/chats")({
  component: ChatsPage,
});

function ChatsPage() {
  const navigate = useNavigate();
  const { chatId } = useParams({ strict: false });
  const { userId, isLoading: userLoading, error: userError } = useCurrentUser();

  // Query user's chats
  const chatsQuery = useQuery(
    convexQuery(api.chats.listByUser, userId ? { userId } : "skip")
  );

  // Create new chat mutation
  const createChatMutation = useMutation({
    mutationFn: useConvexMutation(api.chats.create),
    onSuccess: (chatId: string) => {
      navigate({ to: "/chats/$chatId", params: { chatId } });
    },
  });

  const handleNewChat = () => {
    if (!userId) return;
    createChatMutation.mutate({ userId });
  };

  const isLoading = userLoading || chatsQuery.isLoading;
  const error = userError ?? chatsQuery.error;
  const chats = chatsQuery.data as Doc<"chats">[] | undefined;
  const hasChatSelected = !!chatId;

  return (
    <div className="flex h-full">
      {/* Sidebar - Chat List */}
      <aside
        className={cn(
          "flex h-full w-full flex-col border-r border-border md:w-80",
          hasChatSelected && "hidden md:flex"
        )}
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-muted transition-colors hover:text-foreground"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <h1 className="text-lg font-medium text-foreground">Chats</h1>
          </div>
          <Button
            size="sm"
            onPress={handleNewChat}
            isDisabled={!userId || createChatMutation.isPending}
            data-testid="new-chat-button"
          >
            {createChatMutation.isPending ? (
              <Spinner size="sm" />
            ) : (
              <>
                <Plus className="h-4 w-4" />
                New Chat
              </>
            )}
          </Button>
        </header>

        {/* Chat List Content */}
        <div className="flex-1 overflow-y-auto" data-testid="chat-list">
          {isLoading ? (
            <div className="flex h-full items-center justify-center">
              <Spinner size="lg" />
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center px-4">
              <div className="text-center">
                <p className="text-danger">Failed to load chats</p>
                <p className="mt-2 text-sm text-muted">{error.message}</p>
              </div>
            </div>
          ) : !chats || chats.length === 0 ? (
            <div
              className="flex h-full flex-col items-center justify-center px-4"
              data-testid="empty-state"
            >
              <MessageSquare className="h-12 w-12 text-muted" />
              <h2 className="mt-4 text-lg font-medium text-foreground">
                No chats yet
              </h2>
              <p className="mt-2 text-center text-muted">
                Create a new chat to start a conversation with your data agent.
              </p>
              <Button
                className="mt-6"
                onPress={handleNewChat}
                isDisabled={!userId}
              >
                <Plus className="h-4 w-4" />
                Start a conversation
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {chats.map((chat) => (
                <li key={chat._id}>
                  <Link
                    to="/chats/$chatId"
                    params={{ chatId: chat._id }}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface",
                      chatId === chat._id && "bg-surface"
                    )}
                    data-testid="chat-list-item"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-default">
                      <MessageSquare className="h-5 w-5 text-default-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate font-medium text-foreground"
                        data-testid="chat-title"
                      >
                        {chat.title ?? "New Chat"}
                      </p>
                      <p className="truncate text-sm text-muted">
                        {chat.messages.length > 0
                          ? chat.messages[chat.messages.length - 1]?.content.slice(
                              0,
                              50
                            ) +
                            ((chat.messages[chat.messages.length - 1]?.content
                              .length ?? 0) > 50
                              ? "..."
                              : "")
                          : "No messages yet"}
                      </p>
                    </div>
                    <span className="text-xs text-muted">
                      {formatRelativeTime(chat.updatedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Main Area - Chat View or Empty State */}
      <main
        className={cn(
          "h-full flex-1",
          hasChatSelected ? "" : "hidden md:flex md:items-center md:justify-center"
        )}
      >
        {hasChatSelected ? (
          <Outlet />
        ) : (
          <div className="flex flex-col items-center px-4 text-center">
            <MessageSquare className="h-16 w-16 text-muted" />
            <h2 className="mt-4 text-xl font-medium text-foreground">
              Select a chat
            </h2>
            <p className="mt-2 text-muted">
              Choose a conversation from the sidebar or start a new one.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

/**
 * Format a timestamp as a relative time string (e.g., "2h ago", "Yesterday")
 */
function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;

  return new Date(timestamp).toLocaleDateString();
}
