import mongoose, { Schema, InferSchemaType } from "mongoose";

const chatSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String },
  },
  { timestamps: true }
);

type ChatType = InferSchemaType<typeof chatSchema>;

export const Chat =
  (mongoose.models.Chat as mongoose.Model<ChatType>) ||
  mongoose.model<ChatType>("Chat", chatSchema);
