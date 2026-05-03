import { z } from "zod";

export const relevantFileSchema = z.object({
  path: z.string().optional(),
  language: z.string().optional(),
  excerpt: z.string().optional(),
  content: z.string().optional(),
  metadata: z.record(z.unknown()).optional()
});

export const analyzeErrorInputSchema = z.object({
  error_output: z.string().min(1, "error_output is required"),
  command: z.string().optional(),
  cwd: z.string().optional(),
  package_context: z.record(z.unknown()).optional(),
  relevant_files: z.array(relevantFileSchema).optional(),
  environment: z.record(z.unknown()).optional()
});

export type AnalyzeErrorInput = z.infer<typeof analyzeErrorInputSchema>;
