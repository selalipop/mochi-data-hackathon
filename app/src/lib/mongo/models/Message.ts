import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

// Content block types matching Anthropic SDK + custom C1 blocks
const contentBlockSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["text", "thinking", "tool_use", "tool_result", "c1"],
      required: true,
    },
    // Sequence number for ordering (used to discard stale updates)
    seq: Number,
    // Text blocks
    text: String,
    // Thinking blocks
    thinking: String,
    // Tool use blocks
    id: String, // tool_use block ID from SDK
    name: String, // tool name
    input: Schema.Types.Mixed,
    // Tool result blocks
    tool_use_id: String, // references tool_use.id
    content: Schema.Types.Mixed,
    is_error: Boolean,
    // C1 blocks (custom DSL visualization)
    blockId: String,
    prompt: String,
    dsl: String,
    isPending: Boolean,
    isError: Boolean,
  },
  { _id: false }
);

// Base Message schema (shared fields)
const messageSchema = new Schema(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
      index: true,
    },
    messageId: { type: String, required: true },
  },
  {
    timestamps: true,
    discriminatorKey: "role",
  }
);

messageSchema.index({ chatId: 1, createdAt: 1 });

// UserMessage discriminator schema
const userMessageSchema = new Schema({
  content: { type: String, required: true },
});

// AssistantMessage discriminator schema
export const AssistantStatus = {
  STREAMING: "streaming",
  COMPLETE: "complete",
  ERROR: "error",
} as const;

const assistantMessageSchema = new Schema({
  status: {
    type: String,
    enum: Object.values(AssistantStatus),
    default: AssistantStatus.STREAMING,
  },
  blocks: { type: [contentBlockSchema], default: [] },
  sessionId: String,
  costUsd: Number,
  errorMessage: String,
});

// Type exports
export type ContentBlockType = InferSchemaType<typeof contentBlockSchema>;
type BaseMessageType = InferSchemaType<typeof messageSchema>;
type UserMessageType = BaseMessageType &
  InferSchemaType<typeof userMessageSchema> & { role: "user" };
type AssistantMessageType = BaseMessageType &
  InferSchemaType<typeof assistantMessageSchema> & { role: "assistant" };

// Model exports with hot-reload safety
export const Message: Model<BaseMessageType> =
  mongoose.models.Message || mongoose.model("Message", messageSchema);

export const UserMessage: Model<UserMessageType> =
  (mongoose.models.Message?.discriminators?.user as Model<UserMessageType>) ||
  Message.discriminator<UserMessageType>("user", userMessageSchema);

export const AssistantMessage: Model<AssistantMessageType> =
  (mongoose.models.Message?.discriminators
    ?.assistant as Model<AssistantMessageType>) ||
  Message.discriminator<AssistantMessageType>(
    "assistant",
    assistantMessageSchema
  );
