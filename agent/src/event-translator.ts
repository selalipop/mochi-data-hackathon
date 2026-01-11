/**
 * Event Translator
 *
 * Translates SDK messages into translated events for HTTP callbacks.
 * Accumulates text per block and sends full content with sequence numbers
 * so backend can handle out-of-order arrivals.
 */

import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { parse as parsePartialJson } from "partial-json";
import type {
  TranslatedEvent,
  TextEvent,
  ThinkingEvent,
  ToolStartEvent,
  ToolResultEvent,
  TurnCompleteEvent,
} from "./types.ts";

interface BlockInfo {
  type: "text" | "thinking" | "tool_use" | "tool_result";
  accumulatedText: string; // Full text so far (for text/thinking)
  accumulatedJson: string; // Full JSON so far (for tool_use input)
  seq: number; // Sequence number for this block
  toolUseId?: string;
  toolName?: string; // Store tool name for emitting updates
}

export class EventTranslator {
  // Map from block index to block info
  private blocks: Map<number, BlockInfo> = new Map();
  // Track tool_use blocks by their ID for matching tool_result
  private toolUseIndexById: Map<string, number> = new Map();
  // Next block index for tool_result (not provided by SDK directly)
  private nextBlockIndex = 0;
  // Offset to add to SDK block indices for multi-turn handling
  private turnOffset = 0;

  /**
   * Reset state between queries.
   */
  reset(): void {
    this.blocks.clear();
    this.toolUseIndexById.clear();
    this.nextBlockIndex = 0;
    this.turnOffset = 0;
  }

  /**
   * Translate an SDK message to zero or more outbound events.
   * Yields events as they're generated.
   */
  *translate(
    message: SDKMessage,
    messageId: string,
    sessionId: string | null
  ): Generator<TranslatedEvent> {
    switch (message.type) {
      case "assistant":
        yield* this.handleAssistantMessage(message, messageId);
        break;

      case "stream_event":
        yield* this.handleStreamEvent(message, messageId);
        break;

      case "result":
        yield* this.handleResultMessage(message, messageId, sessionId);
        break;

      // system, user, user_replay, compact_boundary don't produce outbound events
    }
  }

  /**
   * Handle complete assistant messages.
   * These come after streaming is complete for a response.
   * We use these primarily for tool_result which doesn't stream.
   */
  private *handleAssistantMessage(
    message: SDKMessage & { type: "assistant" },
    messageId: string
  ): Generator<TranslatedEvent> {
    const content = message.message.content;

    for (let i = 0; i < content.length; i++) {
      const block = content[i];

      if (block.type === "tool_use") {
        // Only emit if not already emitted via streaming
        if (!this.blocks.has(i)) {
          this.blocks.set(i, {
            type: "tool_use",
            accumulatedText: "",
            accumulatedJson: JSON.stringify(block.input),
            seq: 0,
            toolUseId: block.id,
            toolName: block.name,
          });
          this.toolUseIndexById.set(block.id, i);
          this.nextBlockIndex = Math.max(this.nextBlockIndex, i + 1);

          yield {
            type: "tool_start",
            block_index: i,
            seq: 0,
            tool_use_id: block.id,
            tool: block.name,
            input: block.input as Record<string, unknown>,
            message_id: messageId,
          } as ToolStartEvent;
        }
      } else if (block.type === "tool_result") {
        // tool_result gets a new block index
        const blockIndex = this.nextBlockIndex++;
        this.blocks.set(blockIndex, {
          type: "tool_result",
          accumulatedText: "",
          accumulatedJson: "",
          seq: 0,
          toolUseId: block.tool_use_id,
        });

        yield {
          type: "tool_result",
          block_index: blockIndex,
          seq: 0,
          tool_use_id: block.tool_use_id,
          output: block.content,
          is_error: block.is_error ?? false,
          message_id: messageId,
        } as ToolResultEvent;
      } else if (block.type === "text") {
        const existing = this.blocks.get(i);
        if (existing) {
          // Check if there's new text
          if (block.text !== existing.accumulatedText) {
            existing.accumulatedText = block.text;
            existing.seq++;
            yield {
              type: "text",
              block_index: i,
              seq: existing.seq,
              content: existing.accumulatedText,
              message_id: messageId,
            } as TextEvent;
          }
        } else {
          // New block
          this.blocks.set(i, {
            type: "text",
            accumulatedText: block.text,
            accumulatedJson: "",
            seq: 0,
          });
          this.nextBlockIndex = Math.max(this.nextBlockIndex, i + 1);

          yield {
            type: "text",
            block_index: i,
            seq: 0,
            content: block.text,
            message_id: messageId,
          } as TextEvent;
        }
      } else if (block.type === "thinking") {
        const existing = this.blocks.get(i);
        if (existing) {
          if (block.thinking !== existing.accumulatedText) {
            existing.accumulatedText = block.thinking;
            existing.seq++;
            yield {
              type: "thinking",
              block_index: i,
              seq: existing.seq,
              content: existing.accumulatedText,
              message_id: messageId,
            } as ThinkingEvent;
          }
        } else {
          this.blocks.set(i, {
            type: "thinking",
            accumulatedText: block.thinking,
            accumulatedJson: "",
            seq: 0,
          });
          this.nextBlockIndex = Math.max(this.nextBlockIndex, i + 1);

          yield {
            type: "thinking",
            block_index: i,
            seq: 0,
            content: block.thinking,
            message_id: messageId,
          } as ThinkingEvent;
        }
      }
    }
  }

  /**
   * Handle streaming partial messages.
   * These are RawMessageStreamEvent from the Anthropic SDK.
   */
  private *handleStreamEvent(
    message: SDKMessage & { type: "stream_event" },
    messageId: string
  ): Generator<TranslatedEvent> {
    const event = message.event;

    switch (event.type) {
      case "message_start": {
        // New turn starts - offset all future indices by current nextBlockIndex
        // This prevents later turns from overwriting earlier blocks
        this.turnOffset = this.nextBlockIndex;
        break;
      }

      case "content_block_start": {
        const sdkIndex = event.index;
        const blockIndex = sdkIndex + this.turnOffset;
        const block = event.content_block;
        this.nextBlockIndex = Math.max(this.nextBlockIndex, blockIndex + 1);

        if (block.type === "text") {
          this.blocks.set(blockIndex, {
            type: "text",
            accumulatedText: "",
            accumulatedJson: "",
            seq: 0,
          });
          // Emit initial empty text block
          yield {
            type: "text",
            block_index: blockIndex,
            seq: 0,
            content: "",
            message_id: messageId,
          } as TextEvent;
        } else if (block.type === "thinking") {
          this.blocks.set(blockIndex, {
            type: "thinking",
            accumulatedText: "",
            accumulatedJson: "",
            seq: 0,
          });
          yield {
            type: "thinking",
            block_index: blockIndex,
            seq: 0,
            content: "",
            message_id: messageId,
          } as ThinkingEvent;
        } else if (block.type === "tool_use") {
          this.blocks.set(blockIndex, {
            type: "tool_use",
            accumulatedText: "",
            accumulatedJson: "",
            seq: 0,
            toolUseId: block.id,
            toolName: block.name,
          });
          this.toolUseIndexById.set(block.id, blockIndex);

          yield {
            type: "tool_start",
            block_index: blockIndex,
            seq: 0,
            tool_use_id: block.id,
            tool: block.name,
            input: {}, // Input comes incrementally via deltas
            message_id: messageId,
          } as ToolStartEvent;
        }
        break;
      }

      case "content_block_delta": {
        const sdkIndex = event.index;
        const blockIndex = sdkIndex + this.turnOffset;
        const delta = event.delta;
        const existing = this.blocks.get(blockIndex);

        if (delta.type === "text_delta" && existing) {
          // Accumulate the delta and increment seq
          existing.accumulatedText += delta.text;
          existing.seq++;
          yield {
            type: "text",
            block_index: blockIndex,
            seq: existing.seq,
            content: existing.accumulatedText, // Full text, not delta
            message_id: messageId,
          } as TextEvent;
        } else if (delta.type === "thinking_delta" && existing) {
          existing.accumulatedText += delta.thinking;
          existing.seq++;
          yield {
            type: "thinking",
            block_index: blockIndex,
            seq: existing.seq,
            content: existing.accumulatedText, // Full text, not delta
            message_id: messageId,
          } as ThinkingEvent;
        } else if (delta.type === "input_json_delta" && existing) {
          // Accumulate JSON and parse with partial-json
          existing.accumulatedJson += delta.partial_json;
          existing.seq++;

          // partial-json handles incomplete JSON gracefully
          let parsed: Record<string, unknown> = {};
          try {
            parsed = parsePartialJson(existing.accumulatedJson) as Record<
              string,
              unknown
            >;
          } catch {
            // Even partial-json might fail on very malformed input
            parsed = {};
          }

          yield {
            type: "tool_start",
            block_index: blockIndex,
            seq: existing.seq,
            tool_use_id: existing.toolUseId!,
            tool: existing.toolName!,
            input: parsed,
            message_id: messageId,
          } as ToolStartEvent;
        }
        break;
      }

      // message_start, message_delta, message_stop, content_block_stop
      // don't produce events we care about
    }
  }

  /**
   * Handle result messages (turn completion).
   */
  private *handleResultMessage(
    message: SDKMessage & { type: "result" },
    messageId: string,
    sessionId: string | null
  ): Generator<TranslatedEvent> {
    const event: TurnCompleteEvent = {
      type: "turn_complete",
      session_id: sessionId ?? message.session_id ?? "",
      num_turns: message.num_turns,
      duration_ms: message.duration_ms,
      message_id: messageId,
    };

    // Only include cost for success results
    if (message.subtype === "success" && message.total_cost_usd !== undefined) {
      event.cost_usd = message.total_cost_usd;
    }

    yield event;

    // Reset state after turn completes
    this.reset();
  }
}
