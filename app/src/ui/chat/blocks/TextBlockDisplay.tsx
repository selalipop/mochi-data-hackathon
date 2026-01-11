import type { TextBlock } from "@/lib/chat/useChatStream";
import { Streamdown } from "streamdown";

interface TextBlockDisplayProps {
  block: TextBlock;
  isComplete: boolean;
}

export function TextBlockDisplay({ block, isComplete }: TextBlockDisplayProps) {
  return (
    <div className="text-sm leading-relaxed">
      <Streamdown isAnimating={!isComplete}>
        {block.text}
      </Streamdown>
    </div>
  );
}
