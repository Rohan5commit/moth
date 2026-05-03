import type { AnalyzeErrorInput } from "../schemas/analyze-error.schema.js";
import type { AvoidFix, PriorProjectFix } from "../schemas/fix-brief.schema.js";
import type { NormalizedError } from "./normalize-error.js";

interface BuildBriefArgs {
  input: AnalyzeErrorInput;
  normalized: NormalizedError;
  stack: string;
  priorProjectFixes: PriorProjectFix[];
  avoid: AvoidFix[];
}

export function buildBrief({ input, normalized, stack, priorProjectFixes, avoid }: BuildBriefArgs): {
  likely_cause: string;
  best_first_fix: string;
  verification: string;
} {
  const evidence = evidenceText(normalized);
  const missingContext = missingContextText(input);

  return {
    likely_cause: inferLikelyCause(stack, normalized, priorProjectFixes, evidence, missingContext),
    best_first_fix: inferBestFirstFix(stack, normalized, priorProjectFixes, avoid, evidence, missingContext),
    verification: inferVerification(stack, input.command)
  };
}

function inferLikelyCause(
  stack: string,
  normalized: NormalizedError,
  priorProjectFixes: PriorProjectFix[],
  evidence: string,
  missingContext: string
): string {
  if (priorProjectFixes.length > 0) {
    return `A similar project error previously succeeded with: ${priorProjectFixes[0].fix_attempted}. ${evidence}${missingContext}`;
  }

  const text = normalized.text.toLowerCase();
  let cause: string;

  if (/\bts2307\b|cannot find module|module not found|failed to resolve import/.test(text)) {
    cause = "The failing import or module resolution path is probably missing, misspelled, or not declared in package/TypeScript config.";
  } else if (/\bts2322\b|type .+ is not assignable/.test(text)) {
    cause = "The code likely passes a value whose TypeScript type does not match the target type.";
  } else if (/\bp2021\b|table .+ does not exist|relation .+ does not exist/.test(text)) {
    cause = "The Prisma/database schema and the actual database state are probably out of sync.";
  } else if (/\bp2002\b|unique constraint/.test(text)) {
    cause = "The write likely violates an existing unique constraint.";
  } else if (/eslint|parsing error|no-unused-vars|react-hooks\/rules-of-hooks/.test(text)) {
    cause = "The failure is likely an ESLint rule or parser violation in the referenced file.";
  } else if (/next\.js|next\/|hydration|server component|client component/.test(text) || stack.includes("Next.js")) {
    cause = "The error appears tied to a Next.js runtime/build boundary or module resolution issue.";
  } else if (/vite|failed to resolve import/.test(text) || stack.includes("Vite")) {
    cause = "The error appears tied to Vite import resolution or build configuration.";
  } else {
    cause = "The root cause is not certain from the provided output alone; start from the key error line and the command that produced it.";
  }

  return `${cause} ${evidence}${missingContext}`;
}

function inferBestFirstFix(
  stack: string,
  normalized: NormalizedError,
  priorProjectFixes: PriorProjectFix[],
  avoid: AvoidFix[],
  evidence: string,
  missingContext: string
): string {
  if (priorProjectFixes.length > 0) {
    return `First confirm the prior successful fix still applies, then repeat or adapt it: ${priorProjectFixes[0].fix_attempted}. ${avoidText(avoid)}${evidence}${missingContext}`;
  }

  const text = normalized.text.toLowerCase();
  let fix: string;

  if (/\bts2307\b|cannot find module|module not found|failed to resolve import/.test(text)) {
    fix = "Check the exact import in the key line, confirm the package or local file exists, then fix the path/alias or add the missing dependency/config entry.";
  } else if (/\bts2322\b|type .+ is not assignable/.test(text)) {
    fix = "Open the referenced type and call site, then make the value shape match the declared type instead of weakening the type blindly.";
  } else if (/\bp2021\b|table .+ does not exist|relation .+ does not exist/.test(text)) {
    fix = "Check Prisma schema, migrations, and the target database; apply the missing migration or point the command at the expected database.";
  } else if (/\bp2002\b|unique constraint/.test(text)) {
    fix = "Identify the unique field in the error and handle duplicate input before retrying the write.";
  } else if (/eslint|parsing error|no-unused-vars|react-hooks\/rules-of-hooks/.test(text)) {
    fix = "Open the referenced file and fix the specific lint rule violation without broad rule disables.";
  } else if (stack.includes("Next.js")) {
    fix = "Use the key line to identify whether this is import resolution, server/client boundary, routing, or build config, then change only that narrow surface.";
  } else {
    fix = "Request the smallest missing context first, then patch the code path named by the key error line.";
  }

  return `${fix} ${avoidText(avoid)}${evidence}${missingContext}`;
}

function inferVerification(stack: string, command?: string): string {
  if (command) {
    return `Rerun the failing command: ${command}.`;
  }

  if (stack.includes("ESLint")) {
    return "Run the smallest lint command that covers the referenced file, such as pnpm lint or the original ESLint command.";
  }

  if (stack.includes("TypeScript")) {
    return "Run the project's typecheck command, or pnpm tsc --noEmit if no script is available.";
  }

  if (stack.includes("Next.js") || stack.includes("Vite")) {
    return "Rerun the original build/dev command; if unknown, use the smallest project build command that reproduces the error.";
  }

  return "Rerun the original reproduction command, test, build, typecheck, or lint command that produced the error.";
}

function evidenceText(normalized: NormalizedError): string {
  const keyLines = normalized.keyLines.slice(0, 2).map((line) => truncate(line, 160));
  return keyLines.length > 0 ? `Evidence: ${keyLines.map((line) => `"${line}"`).join(" / ")}.` : "Evidence: no key error line was extracted.";
}

function missingContextText(input: AnalyzeErrorInput): string {
  const missing: string[] = [];
  if (!input.package_context) {
    missing.push("package_context");
  }
  if (!input.relevant_files || input.relevant_files.length === 0) {
    missing.push("relevant_files");
  }
  if (!input.command) {
    missing.push("command");
  }

  return missing.length > 0 ? ` Missing context limits certainty: ${missing.join(", ")}.` : "";
}

function avoidText(avoid: AvoidFix[]): string {
  if (avoid.length === 0) {
    return "";
  }

  return `Avoid repeating prior failed attempt: ${avoid[0].fix_attempted}. `;
}

function truncate(value: string, length: number): string {
  return value.length <= length ? value : `${value.slice(0, length - 3)}...`;
}
