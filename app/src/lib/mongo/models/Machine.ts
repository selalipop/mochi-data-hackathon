import mongoose, { Schema, InferSchemaType } from "mongoose";

export const MachineState = {
  CREATING: "creating",
  STARTED: "started",
  STOPPED: "stopped",
  DESTROYED: "destroyed",
  ERROR: "error",
} as const;

const machineSchema = new Schema(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
      unique: true,
    },
    flyMachineId: { type: String },
    flyAppName: { type: String, required: true },
    region: { type: String },
    state: {
      type: String,
      enum: Object.values(MachineState),
      default: MachineState.CREATING,
    },
    wsAuthToken: { type: String, required: true },
    agentSessionId: { type: String },
    lastHealthCheck: { type: Date },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

machineSchema.index({ flyMachineId: 1 });
machineSchema.index({ state: 1 });

type MachineType = InferSchemaType<typeof machineSchema>;

export const Machine =
  (mongoose.models.Machine as mongoose.Model<MachineType>) ||
  mongoose.model<MachineType>("Machine", machineSchema);
