import type { C1Block } from "@/lib/chat/useChatStream";

interface C1BlockDisplayProps {
  block: C1Block;
  isComplete: boolean;
}

export function C1BlockDisplay({ block, isComplete }: C1BlockDisplayProps) {
  // C1 blocks are in limbo - render a simple placeholder
  return (
    <div className="rounded border border-default/20 bg-default/5 px-3 py-2 text-sm text-muted">
      <span className="font-medium">C1 Block</span>
      {block.isPending && !isComplete && (
        <span className="ml-2 animate-pulse">Loading...</span>
      )}
      {block.isError && <span className="ml-2 text-error">Error</span>}
    </div>
  );
}
