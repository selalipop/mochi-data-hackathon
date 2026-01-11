import mongoose, { Schema, InferSchemaType } from "mongoose";

export const DashboardStatus = {
  CREATED: "created",
  ERROR: "error",
} as const;

const dashboardSchema = new Schema(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },
    messageId: { type: String, required: true },
    name: { type: String, required: true },
    displayName: { type: String },
    notebookPath: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(DashboardStatus),
      default: DashboardStatus.CREATED,
    },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

dashboardSchema.index({ chatId: 1 });
dashboardSchema.index({ chatId: 1, name: 1 }, { unique: true });

type DashboardType = InferSchemaType<typeof dashboardSchema>;

export const Dashboard =
  (mongoose.models.Dashboard as mongoose.Model<DashboardType>) ||
  mongoose.model<DashboardType>("Dashboard", dashboardSchema);
