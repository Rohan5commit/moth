import { z } from "zod";

export const priorProjectFixSchema = z.object({
  fix_attempted: z.string(),
  verification_command: z.string(),
  verification_result: z.enum(["passed", "failed"]),
  notes: z.string().optional(),
  timestamp: z.string(),
  matched_by: z.array(z.string())
});

export const avoidFixSchema = z.object({
  fix_attempted: z.string(),
  reason: z.string(),
  verification_command: z.string(),
  verification_result: z.enum(["passed", "failed"]),
  notes: z.string().optional(),
  timestamp: z.string(),
  matched_by: z.array(z.string())
});

export const fixBriefSchema = z.object({
  analysis_id: z.string(),
  fingerprint: z.string(),
  stack: z.string(),
  likely_cause: z.string(),
  best_first_fix: z.string(),
  verification: z.string(),
  prior_project_fixes: z.array(priorProjectFixSchema),
  avoid: z.array(avoidFixSchema),
  confidence: z.number().min(0).max(1)
});

export type PriorProjectFix = z.infer<typeof priorProjectFixSchema>;
export type AvoidFix = z.infer<typeof avoidFixSchema>;
export type FixBrief = z.infer<typeof fixBriefSchema>;
