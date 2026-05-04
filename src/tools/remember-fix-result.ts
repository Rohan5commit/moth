import { findRegisteredProjectPath } from "../core/analysis-registry.js";
import { getAnalysisProjectPath } from "../core/analysis-store.js";
import { appendMemory, resolveProjectCwd } from "../core/memory-store.js";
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
  const projectPath = await resolveMemoryProjectPath(redactedInput.analysis_id);
  const memoryPath = await appendMemory(projectPath, record);

  return rememberFixResultOutputSchema.parse(redactUnknown({
    recorded: true,
    memory_path: memoryPath,
    timestamp
  }));
}

async function resolveMemoryProjectPath(analysisId: string): Promise<string> {
  const inProcessProjectPath = getAnalysisProjectPath(analysisId);
  if (inProcessProjectPath) {
    return inProcessProjectPath;
  }

  try {
    const registeredProjectPath = await findRegisteredProjectPath(analysisId);
    if (registeredProjectPath) {
      return registeredProjectPath;
    }
  } catch {
    // Fall back safely if the restart registry is unreadable.
  }

  return resolveProjectCwd(process.cwd());
}
