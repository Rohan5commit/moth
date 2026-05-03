import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { fixMemoryRecordSchema, type FixMemoryRecord } from "../schemas/fix-memory-record.schema.js";
import { redactUnknown } from "./redact.js";

export const MEMORY_RELATIVE_PATH = path.join(".moth", "fix-memory.jsonl");
const PROJECT_ROOT_MARKERS = ["package.json", "pnpm-lock.yaml", ".git"];

export function resolveProjectCwd(cwd?: string): string {
  const startingCwd = path.resolve(cwd ?? process.cwd());
  let current = startingCwd;

  for (;;) {
    if (PROJECT_ROOT_MARKERS.some((marker) => existsSync(path.join(current, marker)))) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return startingCwd;
    }

    current = parent;
  }
}

export function getMemoryFilePath(cwd?: string): string {
  return path.join(resolveProjectCwd(cwd), MEMORY_RELATIVE_PATH);
}

export async function readMemory(cwd?: string): Promise<FixMemoryRecord[]> {
  const memoryPath = getMemoryFilePath(cwd);
  let content: string;

  try {
    content = await fs.readFile(memoryPath, "utf8");
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const records: FixMemoryRecord[] = [];
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    try {
      const parsed = fixMemoryRecordSchema.safeParse(JSON.parse(trimmed));
      if (parsed.success) {
        records.push(fixMemoryRecordSchema.parse(redactUnknown(parsed.data)));
      }
    } catch {
      // Ignore malformed lines so one bad record does not break future analysis.
    }
  }

  return records;
}

export async function appendMemory(cwd: string | undefined, record: FixMemoryRecord): Promise<string> {
  const memoryPath = getMemoryFilePath(cwd);
  const redactedRecord = fixMemoryRecordSchema.parse(redactUnknown(record));
  await fs.mkdir(path.dirname(memoryPath), { recursive: true });
  await fs.appendFile(memoryPath, `${JSON.stringify(redactedRecord)}\n`, "utf8");
  return memoryPath;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
