import { resolveProjectCwd } from "./memory-store.js";

const analysisProjectPathById = new Map<string, string>();

export function rememberAnalysisProjectPath(analysisId: string, projectPath: string): void {
  analysisProjectPathById.set(analysisId, resolveProjectCwd(projectPath));
}

export function getAnalysisProjectPath(analysisId: string): string | undefined {
  return analysisProjectPathById.get(analysisId);
}

export function clearAnalysisProjectPathsForTests(): void {
  analysisProjectPathById.clear();
}
