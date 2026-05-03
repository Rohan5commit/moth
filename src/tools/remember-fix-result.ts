import { getAnalysisCwd } from "../core/analysis-store.js";
import { appendMemory } from "../core/memory-store.js";
import { redactUnknown } from "../core/redact.js";
import { fixMemoryRecordSchema } from "../schemas/fix-memory-record.schema.js";
import {
  rememberFixResultInputSchema,
  rememberFixResultOutputSchema,
  type RememberFixResultInput,
  type RememberFixResultOutput
} from "../schemas/remember-fix-result.schema.js";

export async function rememberFixResult(input: RememberFixResultInput): Promise<RememberFixResultOutput> {
  const parsed = rememberFixResultInputSchema.parse(input);
  const redactedInput = redactUnknown(parsed);
  const timestamp = new Date().toISOString();
  const record = fixMemoryRecordSchema.parse({
    timestamp,
    ...redactedInput,
    worked: redactedInput.verification_result === "passed"
  });
  const cwd = getAnalysisCwd(redactedInput.analysis_id) ?? process.cwd();
  const memoryPath = await appendMemory(cwd, record);

  return rememberFixResultOutputSchema.parse({
    recorded: true,
    memory_path: memoryPath,
    timestamp
  });
}
