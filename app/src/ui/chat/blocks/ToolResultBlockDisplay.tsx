import { useState } from "react";
import { ChevronDown, ChevronRight, CheckCircle, XCircle } from "lucide-react";
import type { ToolResultBlock } from "@/lib/chat/useChatStream";

interface ToolResultBlockDisplayProps {
  block: ToolResultBlock;
  isComplete: boolean;
}

export function ToolResultBlockDisplay({
  block,
}: ToolResultBlockDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const isError = block.is_error ?? false;

  return (
    <div
      className={`rounded border ${
        isError ? "border-error/20 bg-error/5" : "border-success/20 bg-success/5"
      }`}
    >
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${
          isError ? "text-error" : "text-success"
        } hover:bg-default/10`}
      >
        {isExpanded ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
        {isError ? (
          <XCircle className="h-4 w-4" />
        ) : (
          <CheckCircle className="h-4 w-4" />
        )}
        <span>{isError ? "Tool Error" : "Tool Result"}</span>
      </button>
      {isExpanded && (
        <div className="border-t border-default/20 px-3 py-2">
          <pre className="overflow-x-auto whitespace-pre-wrap text-xs text-muted">
            {typeof block.content === "string"
              ? block.content
              : JSON.stringify(block.content, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
