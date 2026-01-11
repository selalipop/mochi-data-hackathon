import { useState } from "react";
import { ChevronDown, ChevronRight, Brain } from "lucide-react";
import type { ThinkingBlock } from "@/lib/chat/useChatStream";

interface ThinkingBlockDisplayProps {
  block: ThinkingBlock;
  isComplete: boolean;
}

export function ThinkingBlockDisplay({
  block,
  isComplete,
}: ThinkingBlockDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="rounded border border-default/20 bg-default/5">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-muted hover:bg-default/10"
      >
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
        <Brain className="h-4 w-4" />
        <span>Thinking{!isComplete && "..."}</span>
      </button>
      {isExpanded && (
        <div className="border-t border-default/20 px-3 py-2">
          <pre className="whitespace-pre-wrap text-xs text-muted">
            {block.thinking}
          </pre>
        </div>
      )}
    </div>
  );
}
