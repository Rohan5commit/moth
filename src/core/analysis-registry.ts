import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { resolveProjectCwd } from "./memory-store.js";

const analysisRegistryRecordSchema = z.object({
  timestamp: z.string().min(1),
  analysis_id: z.string().min(1),
  fingerprint: z.string().min(1),
  project_path: z.string().min(1)
});

export type AnalysisRegistryRecord = z.infer<typeof analysisRegistryRecordSchema>;

export function getAnalysisRegistryPath(): string {
  if (process.platform === "win32") {
    return path.join(windowsUserDataDir(), "Moth", "analysis-registry.jsonl");
  }

  return path.join(homeDir(), ".moth", "analysis-registry.jsonl");
}

export async function appendAnalysisRegistryRecord(record: AnalysisRegistryRecord): Promise<void> {
  const parsed = analysisRegistryRecordSchema.parse({
    ...record,
    project_path: resolveProjectCwd(record.project_path)
  });
  const registryPath = getAnalysisRegistryPath();
  await fs.mkdir(path.dirname(registryPath), { recursive: true });
  await fs.appendFile(registryPath, `${JSON.stringify(parsed)}\n`, "utf8");
}

export async function findRegisteredProjectPath(analysisId: string): Promise<string | undefined> {
  const registryPath = getAnalysisRegistryPath();
  let content: string;

  try {
    content = await fs.readFile(registryPath, "utf8");
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }

  let projectPath: string | undefined;
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    try {
      const parsed = analysisRegistryRecordSchema.safeParse(JSON.parse(trimmed));
      if (parsed.success && parsed.data.analysis_id === analysisId) {
        projectPath = resolveProjectCwd(parsed.data.project_path);
      }
    } catch {
      // Ignore malformed lines so a bad registry record does not block memory writes.
    }
  }

  return projectPath;
}

function windowsUserDataDir(): string {
  return process.env.LOCALAPPDATA ?? homeDir();
}

function homeDir(): string {
  return process.env.HOME ?? process.env.USERPROFILE ?? os.homedir();
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
