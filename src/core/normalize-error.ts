export interface NormalizedError {
  text: string;
  lines: string[];
  keyLines: string[];
  keywords: string[];
}

const KEY_LINE_PATTERN =
  /(error|failed|failure|exception|traceback|cannot|can't|module not found|failed to resolve|ts\d{4}|p\d{4}|err_[a-z_]+|eslint|prisma|vite|next\.js|next\/|typeerror|referenceerror|syntaxerror)/i;

const STOP_WORDS = new Set([
  "from",
  "with",
  "that",
  "this",
  "into",
  "your",
  "have",
  "been",
  "were",
  "where",
  "when",
  "then",
  "than",
  "node",
  "error",
  "failed",
  "failure"
]);

export function normalizeError(errorOutput: string): NormalizedError {
  const text = errorOutput
    .replace(/\x1B\[[0-9;]*m/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim();

  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const keyLines = extractKeyLines(lines);

  return {
    text,
    lines,
    keyLines,
    keywords: extractKeywords([...keyLines, text].join("\n"))
  };
}

export function extractKeyLines(lines: string[], limit = 8): string[] {
  const selected: string[] = [];

  for (const line of lines) {
    const isStackFrame = /^\s*(at\s+|node:internal|webpack-internal:)/i.test(line);
    if (!isStackFrame && KEY_LINE_PATTERN.test(line)) {
      selected.push(line);
    }
    if (selected.length >= limit) {
      return selected;
    }
  }

  if (selected.length > 0) {
    return selected;
  }

  return lines.slice(0, Math.min(limit, 5));
}

export function extractKeywords(text: string, limit = 30): string[] {
  const keywords = new Set<string>();
  const codeMatches = text.match(/\b(?:TS\d{4}|P\d{4}|ERR_[A-Z_]+)\b/g) ?? [];

  for (const code of codeMatches) {
    keywords.add(code.toLowerCase());
  }

  for (const match of text.toLowerCase().matchAll(/\b[a-z][a-z0-9_-]{2,}\b/g)) {
    const word = match[0];
    if (!STOP_WORDS.has(word) && word.length <= 40) {
      keywords.add(word);
    }
    if (keywords.size >= limit) {
      break;
    }
  }

  return [...keywords];
}
