import { createHash } from "node:crypto";
import type { NormalizedError } from "./normalize-error.js";

export function generateFingerprint(normalized: NormalizedError, stack: string): string {
  const source = normalized.keyLines.length > 0 ? normalized.keyLines.join("\n") : normalized.text;
  const canonical = canonicalizeForFingerprint(`${stack}\n${source}`);
  const digest = createHash("sha256").update(canonical).digest("hex").slice(0, 16);
  return `moth-${digest}`;
}

export function generateAnalysisId(fingerprint: string, projectCwd: string): string {
  const digest = createHash("sha256").update(`${fingerprint}\n${projectCwd}`).digest("hex").slice(0, 16);
  return `analysis_${fingerprint.replace(/^moth-/, "")}_${digest}`;
}

export function canonicalizeForFingerprint(text: string): string {
  return text
    .toLowerCase()
    .replace(/\b[a-z]:\\[^\s)"']+/gi, "<path>")
    .replace(/(?:^|\s)\/(?:[\w.-]+\/)+[^\s)"']+/g, " <path>")
    .replace(/\b(?:file|webpack|webpack-internal):\/\/[^\s)"']+/g, "<path>")
    .replace(/:\d+:\d+/g, ":<line>:<col>")
    .replace(/\bline\s+\d+\b/g, "line <num>")
    .replace(/\bcol(?:umn)?\s+\d+\b/g, "column <num>")
    .replace(/\b[0-9a-f]{7,40}\b/g, "<hash>")
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/g, "<uuid>")
    .replace(/\b\d+\b/g, "<num>")
    .replace(/\s+/g, " ")
    .trim();
}
