import { z } from "zod";

export const rememberFixResultInputSchema = z.object({
  analysis_id: z.string().min(1, "analysis_id is required"),
  fingerprint: z.string().min(1, "fingerprint is required"),
  stack: z.string().min(1, "stack is required"),
  fix_attempted: z.string().min(1, "fix_attempted is required"),
  verification_command: z.string().min(1, "verification_command is required"),
  verification_result: z.enum(["passed", "failed"]),
  notes: z.string().optional()
});

export const rememberFixResultOutputSchema = z.object({
  recorded: z.literal(true),
  memory_path: z.string(),
  timestamp: z.string()
});

export type RememberFixResultInput = z.infer<typeof rememberFixResultInputSchema>;
export type RememberFixResultOutput = z.infer<typeof rememberFixResultOutputSchema>;
