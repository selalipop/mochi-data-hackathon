import { cn } from "@heroui/react";
import { Loader2, AlertCircle, Sparkles } from "lucide-react";

export interface C1Block {
  blockId: string;
  prompt: string;
  dsl: string;
  isPending: boolean;
  isError: boolean;
  errorMessage?: string;
}

interface C1BlockDisplayProps {
  block: C1Block;
}

export function C1BlockDisplay({ block }: C1BlockDisplayProps) {
  const { isPending, isError, dsl, prompt, errorMessage } = block;

  // Error state
  if (isError) {
    return (
      <div
        className={cn(
          "rounded-lg border border-danger/50 bg-danger/10 p-4",
          "flex items-start gap-3"
        )}
        data-testid="c1-block-error"
      >
        <AlertCircle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-danger">
            Failed to generate component
          </p>
          <p className="text-xs text-danger/80 mt-1">
            {errorMessage || "Unknown error occurred"}
          </p>
          <p className="text-xs text-muted mt-2">Prompt: {prompt}</p>
        </div>
      </div>
    );
  }

  // Loading state (no DSL yet)
  if (isPending && !dsl) {
    return (
      <div
        className={cn(
          "rounded-lg border border-border bg-surface p-4",
          "flex items-center gap-3"
        )}
        data-testid="c1-block-loading"
      >
        <Loader2 className="h-5 w-5 animate-spin text-accent" />
        <div>
          <p className="text-sm text-foreground">Generating component...</p>
          <p className="text-xs text-muted mt-1">{prompt}</p>
        </div>
      </div>
    );
  }

  // Streaming or complete state
  return (
    <div
      className={cn(
        "rounded-lg border bg-surface overflow-hidden",
        isPending ? "border-accent/50" : "border-border"
      )}
      data-testid="c1-block"
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border/50 bg-default/30">
        <Sparkles className="h-4 w-4 text-accent" />
        <span className="text-xs font-medium text-muted">C1 Component</span>
        {isPending && (
          <Loader2 className="h-3 w-3 animate-spin text-accent ml-auto" />
        )}
      </div>

      {/* C1 Component render area */}
      <div className="p-4">
        {/* <C1Component
          c1Response={dsl}
          isStreaming={isPending}
        /> */}
      </div>
    </div>
  );
}
