import { z } from "zod";

export enum NarrativeInstructionType {
  Action = "action",
  Quote = "quote",
  QuickReply = "quickReply",
}
const NarrativeInstructionTypeSchema = z.enum(NarrativeInstructionType);

// Define the Zod schema for NarrativeInstruction
export const NarrativeInstructionSchema = z.object({
  type: NarrativeInstructionTypeSchema,
  value: z.string(),
});

// Define the Zod schema for Instruction
export const InstructionSchema = z.object({
  instructions: z.array(NarrativeInstructionSchema),
  isRegeneration: z.boolean(),
  isQuickReply: z.boolean(),
  critique: z.string().optional(),
  isRemix: z.boolean(),
});

// Derive TypeScript types from Zod schemas if needed
export type NarrativeInstruction = z.infer<typeof NarrativeInstructionSchema>;
export type Instruction = z.infer<typeof InstructionSchema>;
