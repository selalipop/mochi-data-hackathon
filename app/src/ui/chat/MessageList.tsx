import { type ReactNode, useEffect, useRef } from "react";
import { MessageItem } from "./MessageItem";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
}

interface MessageListProps {
  messages: Message[];
  children?: ReactNode;
}

export function MessageList({ messages, children }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, children]);

  return (
    <div className="flex-1 overflow-y-auto" data-testid="message-list">
      <div className="mx-auto max-w-3xl px-4 py-4">
        {messages.length === 0 && !children ? (
          <div className="flex h-full items-center justify-center py-12 text-center">
            <div>
              <p className="text-lg font-medium text-foreground">Start a conversation</p>
              <p className="mt-2 text-muted">
                Send a message to begin chatting with your data agent.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <MessageItem key={message.id} message={message} />
            ))}
            {children}
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
