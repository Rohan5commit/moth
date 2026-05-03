import { z } from "zod";

const vagueVerificationCommands = new Set(["not run", "none", "n/a", "unknown"]);

const requiredTrimmedString = (fieldName: string): z.ZodString =>
  z.string().trim().min(1, `${fieldName} is required`);

export const rememberFixResultInputSchema = z.object({
  analysis_id: requiredTrimmedString("analysis_id"),
  fingerprint: requiredTrimmedString("fingerprint"),
  stack: requiredTrimmedString("stack"),
  fix_attempted: requiredTrimmedString("fix_attempted"),
  verification_command: requiredTrimmedString("verification_command").refine(
    (command) => !vagueVerificationCommands.has(command.toLowerCase()),
    "verification_command must be the concrete command that was actually run"
  ),
  verification_result: z.enum(["passed", "failed"]),
  notes: z.string().trim().optional()
}).strict();

export const rememberFixResultOutputSchema = z.object({
  recorded: z.literal(true),
  memory_path: z.string(),
  timestamp: z.string()
});

export type RememberFixResultInput = z.infer<typeof rememberFixResultInputSchema>;
export type RememberFixResultOutput = z.infer<typeof rememberFixResultOutputSchema>;
