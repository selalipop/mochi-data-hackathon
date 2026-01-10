/**
 * Event Translator
 *
 * Translates SDK messages into translated events for HTTP callbacks.
 *
 * Key insight: With streaming enabled, SDK yields complete message objects
 * with partial content (not delta patches). We track what's been sent
 * to extract only new content.
 */

import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type {
  TranslatedEvent,
  TextEvent,
  ThinkingEvent,
  ToolStartEvent,
  ToolResultEvent,
  TurnCompleteEvent,
} from "./types.ts";

interface ContentBlockState {
  textLength: number;
  thinkingLength: number;
  emittedToolIds: Set<string>;
}

export class EventTranslator {
  private blockState: ContentBlockState = {
    textLength: 0,
    thinkingLength: 0,
    emittedToolIds: new Set(),
  };

  /**
   * Reset state between queries.
   */
  reset(): void {
    this.blockState = {
      textLength: 0,
      thinkingLength: 0,
      emittedToolIds: new Set(),
    };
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
   */
  private *handleAssistantMessage(
    message: SDKMessage & { type: "assistant" },
    messageId: string
  ): Generator<TranslatedEvent> {
    const content = message.message.content;

    for (const block of content) {
      if (block.type === "tool_use") {
        // Only emit if not already emitted via streaming
        if (!this.blockState.emittedToolIds.has(block.id)) {
          this.blockState.emittedToolIds.add(block.id);
          yield {
            type: "tool_start",
            tool_use_id: block.id,
            tool: block.name,
            input: block.input as Record<string, unknown>,
            message_id: messageId,
          } as ToolStartEvent;
        }
      } else if (block.type === "tool_result") {
        yield {
          type: "tool_result",
          tool_use_id: block.tool_use_id,
          output: block.content,
          is_error: block.is_error ?? false,
          message_id: messageId,
        } as ToolResultEvent;
      } else if (block.type === "text") {
        // Emit any remaining text not sent via streaming
        const newText = block.text.slice(this.blockState.textLength);
        if (newText.length > 0) {
          this.blockState.textLength = block.text.length;
          yield {
            type: "text",
            content: newText,
            message_id: messageId,
          } as TextEvent;
        }
      } else if (block.type === "thinking") {
        // Emit any remaining thinking not sent via streaming
        const newThinking = block.thinking.slice(this.blockState.thinkingLength);
        if (newThinking.length > 0) {
          this.blockState.thinkingLength = block.thinking.length;
          yield {
            type: "thinking",
            content: newThinking,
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
      case "content_block_delta": {
        const delta = event.delta;

        if (delta.type === "text_delta") {
          yield {
            type: "text",
            content: delta.text,
            message_id: messageId,
          } as TextEvent;
          // Track for deduplication
          this.blockState.textLength += delta.text.length;
        } else if (delta.type === "thinking_delta") {
          yield {
            type: "thinking",
            content: delta.thinking,
            message_id: messageId,
          } as ThinkingEvent;
          // Track for deduplication
          this.blockState.thinkingLength += delta.thinking.length;
        }
        break;
      }

      case "content_block_start": {
        const block = event.content_block;

        if (block.type === "tool_use") {
          this.blockState.emittedToolIds.add(block.id);
          yield {
            type: "tool_start",
            tool_use_id: block.id,
            tool: block.name,
            input: {}, // Input comes incrementally via deltas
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
