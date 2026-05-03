import { analyzeErrorInputSchema, type AnalyzeErrorInput } from "../schemas/analyze-error.schema.js";
import { fixBriefSchema, type FixBrief } from "../schemas/fix-brief.schema.js";
import { appendAnalysisRegistryRecord } from "../core/analysis-registry.js";
import { rememberAnalysisProjectPath } from "../core/analysis-store.js";
import { buildBrief } from "../core/build-brief.js";
import { detectStack } from "../core/detect-stack.js";
import { generateAnalysisId, generateFingerprint } from "../core/fingerprint.js";
import { matchMemory, toAvoidFix, toPriorProjectFix } from "../core/match-memory.js";
import { normalizeError } from "../core/normalize-error.js";
import { readMemory, resolveProjectCwd } from "../core/memory-store.js";
import { redactUnknown } from "../core/redact.js";

export async function analyzeError(input: AnalyzeErrorInput): Promise<FixBrief> {
  const parsed = analyzeErrorInputSchema.parse(input);
  const redactedInput = redactUnknown(parsed);
  const normalized = normalizeError(redactedInput.error_output);
  const stack = detectStack({ input: redactedInput, normalized });
  const fingerprint = generateFingerprint(normalized, stack);
  const projectCwd = resolveProjectCwd(redactedInput.cwd);
  const analysisId = generateAnalysisId(fingerprint, projectCwd);

  rememberAnalysisProjectPath(analysisId, projectCwd);
  await writeAnalysisRegistry({
    analysis_id: analysisId,
    fingerprint,
    project_path: projectCwd
  });

  const memory = await readMemory(projectCwd);
  const memoryMatches = matchMemory({
    records: memory,
    fingerprint,
    stack,
    keywords: normalized.keywords
  });

  const priorProjectFixes = memoryMatches.successes.map(toPriorProjectFix);
  const avoid = memoryMatches.failures.map(toAvoidFix);
  const brief = buildBrief({
    input: redactedInput,
    normalized,
    stack,
    priorProjectFixes,
    avoid
  });

  const output = fixBriefSchema.parse({
    analysis_id: analysisId,
    fingerprint,
    stack,
    ...brief,
    prior_project_fixes: priorProjectFixes,
    avoid,
    confidence: confidenceFor({
      stack,
      input: redactedInput,
      hasExactMemoryMatch: [...memoryMatches.successes, ...memoryMatches.failures].some((match) =>
        match.matchedBy.includes("fingerprint")
      )
    })
  });

  return fixBriefSchema.parse(redactUnknown(output));
}

async function writeAnalysisRegistry({
  analysis_id,
  fingerprint,
  project_path
}: {
  analysis_id: string;
  fingerprint: string;
  project_path: string;
}): Promise<void> {
  try {
    await appendAnalysisRegistryRecord({
      timestamp: new Date().toISOString(),
      analysis_id,
      fingerprint,
      project_path
    });
  } catch {
    // The registry is a convenience for restart recovery; analysis should still work without it.
  }
}

function confidenceFor({
  stack,
  input,
  hasExactMemoryMatch
}: {
  stack: string;
  input: AnalyzeErrorInput;
  hasExactMemoryMatch: boolean;
}): number {
  let confidence = 0.35;

  if (stack !== "unknown") {
    confidence += 0.2;
  }
  if (input.package_context) {
    confidence += 0.1;
  }
  if (input.relevant_files && input.relevant_files.length > 0) {
    confidence += 0.1;
  }
  if (input.command) {
    confidence += 0.05;
  }
  if (hasExactMemoryMatch) {
    confidence += 0.15;
  }

  return Math.min(0.9, Number(confidence.toFixed(2)));
}
