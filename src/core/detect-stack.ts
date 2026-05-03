import type { AnalyzeErrorInput } from "../schemas/analyze-error.schema.js";
import type { NormalizedError } from "./normalize-error.js";

interface DetectStackArgs {
  input: AnalyzeErrorInput;
  normalized: NormalizedError;
}

const PACKAGE_FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

export function detectStack({ input, normalized }: DetectStackArgs): string {
  const packageNames = collectPackageNames(input.package_context);
  const searchable = [
    normalized.text,
    input.command,
    JSON.stringify(input.environment ?? {}),
    ...(input.relevant_files ?? []).flatMap((file) => [file.path, file.language, file.excerpt, file.content]),
    [...packageNames].join(" ")
  ]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();

  const labels: string[] = [];
  const hasPackage = (name: string) => packageNames.has(name.toLowerCase());
  const add = (label: string, detected: boolean) => {
    if (detected && !labels.includes(label)) {
      labels.push(label);
    }
  };

  add("Next.js", hasPackage("next") || /\bnext(?:\.js|\/| build| dev| start)\b/.test(searchable));
  add("React", hasPackage("react") || /\breact\b/.test(searchable));
  add("Vite", hasPackage("vite") || /\bvite\b|failed to resolve import/.test(searchable));
  add("TypeScript", hasPackage("typescript") || /\btsc\b|\bts\d{4}\b|typescript/.test(searchable));
  add("Prisma", hasPackage("prisma") || hasPackage("@prisma/client") || /\bprisma\b|\bp\d{4}\b|schema\.prisma/.test(searchable));
  add("ESLint", hasPackage("eslint") || /\beslint\b|linting failed|parsing error/.test(searchable));
  add("Node.js", /\berr_[a-z_]+\b|node:internal|npm err!|pnpm/.test(searchable));

  return labels.length > 0 ? labels.join(", ") : "unknown";
}

function collectPackageNames(packageContext: AnalyzeErrorInput["package_context"]): Set<string> {
  const names = new Set<string>();
  if (!packageContext || typeof packageContext !== "object") {
    return names;
  }

  for (const field of PACKAGE_FIELDS) {
    const value = packageContext[field];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const packageName of Object.keys(value)) {
        names.add(packageName.toLowerCase());
      }
    }
  }

  return names;
}
