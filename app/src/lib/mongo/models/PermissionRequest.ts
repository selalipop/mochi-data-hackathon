import mongoose, { Schema, InferSchemaType } from "mongoose";

export const PermissionStatus = {
  PENDING: "pending",
  APPROVED: "approved",
  DENIED: "denied",
} as const;

const permissionRequestSchema = new Schema(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },
    messageId: { type: String, required: true },
    requestId: { type: String, required: true, unique: true },
    toolName: { type: String, required: true },
    toolInput: { type: Schema.Types.Mixed },
    status: {
      type: String,
      enum: Object.values(PermissionStatus),
      default: PermissionStatus.PENDING,
    },
    denialMessage: { type: String },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

permissionRequestSchema.index({ chatId: 1 });
permissionRequestSchema.index({ chatId: 1, status: 1 });

type PermissionRequestType = InferSchemaType<typeof permissionRequestSchema>;

export const PermissionRequest =
  (mongoose.models.PermissionRequest as mongoose.Model<PermissionRequestType>) ||
  mongoose.model<PermissionRequestType>("PermissionRequest", permissionRequestSchema);
