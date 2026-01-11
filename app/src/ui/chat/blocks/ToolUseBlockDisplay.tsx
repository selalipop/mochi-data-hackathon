import { useState } from "react";
import { ChevronDown, ChevronRight, Wrench } from "lucide-react";
import type { ToolUseBlock } from "@/lib/chat/useChatStream";

interface ToolUseBlockDisplayProps {
  block: ToolUseBlock;
  isComplete: boolean;
}

export function ToolUseBlockDisplay({
  block,
  isComplete,
}: ToolUseBlockDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="rounded border border-warning/20 bg-warning/5">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-warning hover:bg-warning/10"
      >
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
        <Wrench className="h-4 w-4" />
        <span className="font-medium">{block.name}</span>
        {!isComplete && (
          <span className="ml-auto text-xs opacity-70">Running...</span>
        )}
      </button>
      {isExpanded && (
        <div className="border-t border-warning/20 px-3 py-2">
          <div className="text-xs text-muted">
            <div className="mb-1 font-medium">Input:</div>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-default/10 p-2">
              {JSON.stringify(block.input, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
