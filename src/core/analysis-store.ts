const analysisCwdById = new Map<string, string>();

export function rememberAnalysisCwd(analysisId: string, cwd: string): void {
  analysisCwdById.set(analysisId, cwd);
}

export function getAnalysisCwd(analysisId: string): string | undefined {
  return analysisCwdById.get(analysisId);
}
