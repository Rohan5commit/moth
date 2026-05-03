import { z } from "zod";

export const fixMemoryRecordSchema = z.object({
  timestamp: z.string().min(1),
  analysis_id: z.string().min(1),
  fingerprint: z.string().min(1),
  stack: z.string().min(1),
  fix_attempted: z.string().min(1),
  worked: z.boolean(),
  verification: z.string().optional(),
  notes: z.string().optional()
});

export type FixMemoryRecord = z.infer<typeof fixMemoryRecordSchema>;
