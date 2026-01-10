import mongoose, { Schema, InferSchemaType } from "mongoose";

export const StreamStatus = {
  IDLE: "idle",
  STREAMING: "streaming",
  AWAITING_PERMISSION: "awaiting_permission",
  COMPLETE: "complete",
  ERROR: "error",
} as const;

const toolEventSchema = new Schema(
  {
    type: { type: String, enum: ["start", "result"], required: true },
    toolUseId: { type: String, required: true },
    toolName: { type: String, required: true },
    input: { type: Schema.Types.Mixed },
    output: { type: Schema.Types.Mixed },
    isError: { type: Boolean },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const c1BlockSchema = new Schema(
  {
    blockId: { type: String, required: true },
    prompt: { type: String, required: true },
    dsl: { type: String, default: "" },
    isPending: { type: Boolean, default: true },
    isError: { type: Boolean, default: false },
    errorMessage: { type: String },
    createdAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { _id: false }
);

const chatStreamSchema = new Schema(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
      index: true,
    },
    messageId: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(StreamStatus),
      default: StreamStatus.IDLE,
    },
    accumulatedText: { type: String, default: "" },
    thinkingText: { type: String },
    toolEvents: { type: [toolEventSchema], default: [] },
    c1Blocks: { type: [c1BlockSchema], default: [] },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

chatStreamSchema.index({ chatId: 1, messageId: 1 });

type ChatStreamType = InferSchemaType<typeof chatStreamSchema>;

export const ChatStream =
  (mongoose.models.ChatStream as mongoose.Model<ChatStreamType>) ||
  mongoose.model<ChatStreamType>("ChatStream", chatStreamSchema);
