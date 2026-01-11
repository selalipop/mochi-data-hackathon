import type { TextBlock } from "@/lib/chat/useChatStream";

interface TextBlockDisplayProps {
  block: TextBlock;
  isComplete: boolean;
}

export function TextBlockDisplay({ block, isComplete }: TextBlockDisplayProps) {
  return (
    <div className="whitespace-pre-wrap text-sm leading-relaxed">
      {block.text}
      {!isComplete && (
        <span className="ml-1 inline-block h-4 w-1 animate-pulse bg-current" />
      )}
    </div>
  );
}
