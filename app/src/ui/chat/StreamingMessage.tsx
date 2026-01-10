import { cn } from "@heroui/react";
import { Bot, Brain } from "lucide-react";
import { ToolUseDisplay } from "./ToolUseDisplay";
import { C1BlockDisplay, type C1Block } from "./C1BlockDisplay";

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
  c1Blocks?: C1Block[] | unknown[];
  errorMessage?: string | null;
  updatedAt: Date;
}

interface StreamingMessageProps {
  state: StreamingState;
  "data-streaming"?: string;
}

export function StreamingMessage({ state, ...props }: StreamingMessageProps) {
  const hasText = !!state.accumulatedText;
  const hasThinking = !!state.thinkingText;
  const hasToolEvents = state.toolEvents.length > 0;
  // c1Blocks may not exist in old documents, so default to empty array
  const c1Blocks = (state.c1Blocks ?? []) as C1Block[];
  const hasC1Blocks = c1Blocks.length > 0;
  const isError = state.status === "error";

  return (
    <div
      className="flex gap-3"
      data-testid="streaming-message"
      {...props}
    >
      {/* Avatar */}
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-default text-default-foreground">
        <Bot className="h-4 w-4" />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1 space-y-3">
        {/* Thinking indicator */}
        {hasThinking && (
          <div className="flex items-start gap-2 rounded-lg bg-default/50 px-3 py-2">
            <Brain className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            <p className="text-sm italic text-muted">{state.thinkingText}</p>
          </div>
        )}

        {/* Tool events */}
        {hasToolEvents && (
          <div className="space-y-2">
            {state.toolEvents.map((event, index) => (
              <ToolUseDisplay key={`${event.toolUseId}-${event.type}-${index}`} event={event} />
            ))}
          </div>
        )}

        {/* C1 Blocks */}
        {hasC1Blocks && (
          <div className="space-y-3">
            {c1Blocks.map((block) => (
              <C1BlockDisplay key={block.blockId} block={block} />
            ))}
          </div>
        )}

        {/* Text content */}
        {hasText && (
          <div
            className={cn(
              "max-w-[80%] rounded-2xl px-4 py-2",
              "bg-surface text-surface-foreground"
            )}
          >
            <p
              className="whitespace-pre-wrap text-sm leading-relaxed"
              data-testid="streaming-text"
            >
              {state.accumulatedText}
            </p>
          </div>
        )}

        {/* Error state */}
        {isError && (
          <div className="rounded-lg border border-danger bg-danger/10 px-3 py-2">
            <p className="text-sm text-danger">
              {state.errorMessage ?? "An error occurred"}
            </p>
          </div>
        )}

        {/* Streaming cursor */}
        {state.status === "streaming" && !hasText && !hasThinking && !hasToolEvents && !hasC1Blocks && (
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
            <span className="text-sm text-muted">Thinking...</span>
          </div>
        )}
      </div>
    </div>
  );
}
