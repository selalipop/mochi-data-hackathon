import { cn } from "@heroui/react";
import { User, Bot } from "lucide-react";
import type {
  Message,
  UserMessage,
  AssistantMessage,
  ContentBlock,
} from "@/lib/chat/useChatStream";
import { TextBlockDisplay } from "./blocks/TextBlockDisplay";
import { ThinkingBlockDisplay } from "./blocks/ThinkingBlockDisplay";
import { ToolUseBlockDisplay } from "./blocks/ToolUseBlockDisplay";
import { ToolResultBlockDisplay } from "./blocks/ToolResultBlockDisplay";
import { C1BlockDisplay } from "./blocks/C1BlockDisplay";

interface MessageItemProps {
  message: Message;
}

function isUserMessage(message: Message): message is UserMessage {
  return message.role === "user";
}

function isAssistantMessage(message: Message): message is AssistantMessage {
  return message.role === "assistant";
}

function BlockRenderer({
  block,
  isComplete,
}: {
  block: ContentBlock;
  isComplete: boolean;
}) {
  switch (block.type) {
    case "text":
      return <TextBlockDisplay block={block} isComplete={isComplete} />;
    case "thinking":
      return <ThinkingBlockDisplay block={block} isComplete={isComplete} />;
    case "tool_use":
      return <ToolUseBlockDisplay block={block} isComplete={isComplete} />;
    case "tool_result":
      return <ToolResultBlockDisplay block={block} isComplete={isComplete} />;
    case "c1":
      return <C1BlockDisplay block={block} isComplete={isComplete} />;
    default:
      return null;
  }
}

export function MessageItem({ message }: MessageItemProps) {
  const isUser = isUserMessage(message);

  return (
    <div
      className={cn("flex gap-3", isUser && "flex-row-reverse")}
      data-testid="message-item"
      data-role={message.role}
    >
      {/* Avatar */}
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isUser
            ? "bg-accent text-accent-foreground"
            : "bg-default text-default-foreground"
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      {/* Message content */}
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2",
          isUser
            ? "bg-accent text-accent-foreground"
            : "bg-surface text-surface-foreground"
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {message.content}
          </p>
        ) : isAssistantMessage(message) ? (
          <AssistantContent message={message} />
        ) : null}
      </div>
    </div>
  );
}

function AssistantContent({ message }: { message: AssistantMessage }) {
  const isComplete = message.status === "complete";
  const isError = message.status === "error";

  // If no blocks yet (still initializing), show a loading indicator
  if (message.blocks.length === 0 && !isComplete) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="animate-pulse">Thinking...</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {message.blocks.map((block, index) => (
        <BlockRenderer
          key={`${message.messageId}-block-${index}`}
          block={block}
          isComplete={isComplete}
        />
      ))}
      {isError && message.errorMessage && (
        <div className="mt-2 rounded bg-error/10 px-2 py-1 text-sm text-error">
          Error: {message.errorMessage}
        </div>
      )}
    </div>
  );
}
