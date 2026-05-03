import type { AvoidFix, PriorProjectFix } from "../schemas/fix-brief.schema.js";
import type { FixMemoryRecord } from "../schemas/fix-memory-record.schema.js";

export interface MemoryMatch {
  record: FixMemoryRecord;
  score: number;
  matchedBy: string[];
}

interface MatchMemoryArgs {
  records: FixMemoryRecord[];
  fingerprint: string;
  stack: string;
  keywords: string[];
}

export function matchMemory({ records, fingerprint, stack, keywords }: MatchMemoryArgs): {
  successes: MemoryMatch[];
  failures: MemoryMatch[];
} {
  const matches = records
    .map((record) => scoreRecord(record, fingerprint, stack, keywords))
    .filter((match): match is MemoryMatch => Boolean(match))
    .sort((a, b) => b.score - a.score || b.record.timestamp.localeCompare(a.record.timestamp));

  return {
    successes: matches.filter((match) => match.record.worked).slice(0, 3),
    failures: matches.filter((match) => !match.record.worked).slice(0, 3)
  };
}

export function toPriorProjectFix(match: MemoryMatch): PriorProjectFix {
  return {
    fix_attempted: match.record.fix_attempted,
    verification_command: match.record.verification_command,
    verification_result: match.record.verification_result,
    notes: match.record.notes,
    timestamp: match.record.timestamp,
    matched_by: match.matchedBy
  };
}

export function toAvoidFix(match: MemoryMatch): AvoidFix {
  return {
    fix_attempted: match.record.fix_attempted,
    reason: "A similar prior fix attempt was recorded as failed in this project.",
    verification_command: match.record.verification_command,
    verification_result: match.record.verification_result,
    notes: match.record.notes,
    timestamp: match.record.timestamp,
    matched_by: match.matchedBy
  };
}

function scoreRecord(
  record: FixMemoryRecord,
  fingerprint: string,
  stack: string,
  keywords: string[]
): MemoryMatch | undefined {
  let score = 0;
  const matchedBy: string[] = [];

  if (record.fingerprint === fingerprint) {
    score += 100;
    matchedBy.push("fingerprint");
  }

  const stackOverlap = intersect(splitStack(record.stack), splitStack(stack));
  if (stackOverlap.length > 0) {
    score += stackOverlap.length * 10;
    matchedBy.push(`stack:${stackOverlap.join(",")}`);
  }

  const haystack = [record.stack, record.fix_attempted, record.verification_command, record.verification_result, record.notes]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const keywordMatches = keywords.filter((keyword) => keyword.length >= 4 && haystack.includes(keyword)).slice(0, 5);
  if (keywordMatches.length > 0) {
    score += keywordMatches.length * 3;
    matchedBy.push(`keywords:${keywordMatches.join(",")}`);
  }

  if (record.fingerprint !== fingerprint && score < 13) {
    return undefined;
  }

  return { record, score, matchedBy };
}

function splitStack(stack: string): string[] {
  return stack
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part && part !== "unknown");
}

function intersect(left: string[], right: string[]): string[] {
  return left.filter((item) => right.includes(item));
}
