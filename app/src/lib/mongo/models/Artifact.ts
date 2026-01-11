import mongoose, { Schema, InferSchemaType } from "mongoose";

export const ArtifactStatus = {
  CREATED: "created",
  ERROR: "error",
} as const;

const artifactSchema = new Schema(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },
    messageId: { type: String, required: true },
    artifactId: { type: String, required: true, unique: true },
    fileName: { type: String, required: true },
    displayName: { type: String },
    mimeType: { type: String, required: true },
    fileSizeBytes: { type: Number, required: true },
    contentBase64: { type: String, required: true },
    sourcePath: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(ArtifactStatus),
      default: ArtifactStatus.CREATED,
    },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

artifactSchema.index({ chatId: 1 });
artifactSchema.index({ artifactId: 1 }, { unique: true });
artifactSchema.index({ chatId: 1, createdAt: -1 });

type ArtifactType = InferSchemaType<typeof artifactSchema>;

export const Artifact =
  (mongoose.models.Artifact as mongoose.Model<ArtifactType>) ||
  mongoose.model<ArtifactType>("Artifact", artifactSchema);
