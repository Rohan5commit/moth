import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  appendAnalysisRegistryRecord,
  getAnalysisRegistryPath
} from "../src/core/analysis-registry.js";
import { clearAnalysisProjectPathsForTests } from "../src/core/analysis-store.js";
import { generateFingerprint } from "../src/core/fingerprint.js";
import { normalizeError } from "../src/core/normalize-error.js";
import { redactText, redactUnknown } from "../src/core/redact.js";
import { detectStack } from "../src/core/detect-stack.js";
import { getMemoryFilePath, readMemory, resolveProjectCwd } from "../src/core/memory-store.js";
import { createMothServer } from "../src/server.js";
import { analyzeErrorInputSchema } from "../src/schemas/analyze-error.schema.js";
import { fixBriefSchema } from "../src/schemas/fix-brief.schema.js";
import {
  rememberFixResultInputSchema,
  rememberFixResultOutputSchema
} from "../src/schemas/remember-fix-result.schema.js";
import { analyzeError } from "../src/tools/analyze-error.js";
import { rememberFixResult } from "../src/tools/remember-fix-result.js";

describe("Moth v0.1", () => {
  beforeEach(async () => {
    const userDataDir = await tempDir();
    vi.stubEnv("LOCALAPPDATA", userDataDir);
    vi.stubEnv("HOME", userDataDir);
    vi.stubEnv("USERPROFILE", userDataDir);
    clearAnalysisProjectPathsForTests();
  });

  afterEach(() => {
    clearAnalysisProjectPathsForTests();
    vi.unstubAllEnvs();
  });

  it("redacts common secrets in text and structured values", () => {
    const redacted = redactText(
      "OPENAI_API_KEY=sk-1234567890abcdefghijkl DATABASE_URL=postgres://user:pass@localhost/db Authorization: Bearer abcdefghijklmnopqrstuvwxyz"
    );

    expect(redacted).not.toContain("sk-1234567890");
    expect(redacted).not.toContain("user:pass");
    expect(redacted).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(redacted).toContain("[REDACTED_SECRET]");
    expect(redacted).toContain("[REDACTED_DATABASE_URL]");
    expect(redacted).toContain("[REDACTED_AUTH_HEADER]");
    expect(redactText("C:\\repo\\src\\app.ts error TS2307 package @modelcontextprotocol/sdk")).toBe(
      "C:\\repo\\src\\app.ts error TS2307 package @modelcontextprotocol/sdk"
    );

    const object = redactUnknown({
      nested: {
        token: "secret-value",
        DATABASE_URL: "postgres://user:pass@localhost/db",
        private_key: "short-secret",
        cookie: "session=secret",
        message: "safe text"
      }
    });

    expect(object.nested.token).toBe("[REDACTED_TOKEN]");
    expect(object.nested.DATABASE_URL).toBe("[REDACTED_DATABASE_URL]");
    expect(object.nested.private_key).toBe("[REDACTED_PRIVATE_KEY]");
    expect(object.nested.cookie).toBe("[REDACTED_COOKIE]");
    expect(object.nested.message).toBe("safe text");

    const dependencyContext = redactUnknown({
      dependencies: {
        "next-auth": "latest",
        "@modelcontextprotocol/sdk": "1.29.0"
      }
    });
    expect(dependencyContext.dependencies["next-auth"]).toBe("latest");
    expect(dependencyContext.dependencies["@modelcontextprotocol/sdk"]).toBe("1.29.0");
  });

  it("redacts .env style API keys with stable placeholders", () => {
    const redacted = redactText("OPENAI_API_KEY=\"sk-1234567890abcdefghijkl\"\nTOKEN=secret-token");

    expect(redacted).toContain("OPENAI_API_KEY=[REDACTED_SECRET]");
    expect(redacted).toContain("TOKEN=[REDACTED_TOKEN]");
    expect(redacted).not.toContain("sk-1234567890abcdefghijkl");
    expect(redacted).not.toContain("secret-token");
  });

  it("redacts bearer tokens and auth headers", () => {
    const redacted = redactText(
      "Authorization: Bearer abcdefghijklmnopqrstuvwxyz\nBearer zyxwvutsrqponmlkjihgfedcba"
    );

    expect(redacted).toContain("Authorization: [REDACTED_AUTH_HEADER]");
    expect(redacted).toContain("Bearer [REDACTED_TOKEN]");
    expect(redacted).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(redacted).not.toContain("zyxwvutsrqponmlkjihgfedcba");
  });

  it("redacts database URLs", () => {
    const redacted = redactText(
      "postgresql://user:pass@db.example.com:5432/app?sslmode=require mysql://root:secret@localhost/app mongodb+srv://user:pass@cluster.example/app redis://:password@localhost:6379/0"
    );

    expect(redacted.match(/\[REDACTED_DATABASE_URL\]/g)).toHaveLength(4);
    expect(redacted).not.toContain("user:pass");
    expect(redacted).not.toContain("root:secret");
    expect(redacted).not.toContain(":password");
  });

  it("redacts private key blocks", () => {
    const redacted = redactText(
      "-----BEGIN RSA PRIVATE KEY-----\nabc123secret\n-----END RSA PRIVATE KEY-----"
    );

    expect(redacted).toBe("[REDACTED_PRIVATE_KEY]");
    expect(redacted).not.toContain("abc123secret");
  });

  it("redacts cookie and basic auth headers", () => {
    const redacted = redactText(
      "Cookie: session=abc123; theme=dark\nSet-Cookie: auth=secret; HttpOnly\nAuthorization: Basic dXNlcjpwYXNz\nBasic dXNlcjpwYXNz"
    );

    expect(redacted).toContain("Cookie: [REDACTED_COOKIE]");
    expect(redacted).toContain("Set-Cookie: [REDACTED_COOKIE]");
    expect(redacted).toContain("Authorization: [REDACTED_AUTH_HEADER]");
    expect(redacted).toContain("Basic [REDACTED_AUTH_HEADER]");
    expect(redacted).not.toContain("session=abc123");
    expect(redacted).not.toContain("dXNlcjpwYXNz");
  });

  it("normalizes errors and generates stable fingerprints across paths and line numbers", () => {
    const left = normalizeError("C:\\repo\\src\\app.ts:12:5 - error TS2307: Cannot find module '@/x'");
    const right = normalizeError("D:\\other\\src\\app.ts:99:2 - error TS2307: Cannot find module '@/x'");

    expect(left.keyLines[0]).toContain("TS2307");
    expect(generateFingerprint(left, "TypeScript")).toBe(generateFingerprint(right, "TypeScript"));
  });

  it("keeps fingerprints stable after redacting different secret values", async () => {
    const cwd = await tempDir();
    const first = await analyzeError({
      error_output: "Error: request failed with OPENAI_API_KEY=sk-1234567890abcdefghijkl",
      cwd
    });
    const second = await analyzeError({
      error_output: "Error: request failed with OPENAI_API_KEY=sk-abcdefghijklmnopqrstuvwxyz123456",
      cwd
    });

    expect(first.fingerprint).toBe(second.fingerprint);
  });

  it("detects common stacks from fixtures and package context", async () => {
    const next = await fixture("nextjs-error.txt");
    const prisma = await fixture("prisma-error.txt");
    const vite = await fixture("vite-error.txt");
    const eslint = await fixture("eslint-error.txt");

    expect(detectStack({ input: { error_output: next, package_context: deps({ next: "latest", typescript: "latest" }) }, normalized: normalizeError(next) })).toContain("Next.js");
    expect(detectStack({ input: { error_output: prisma, package_context: deps({ prisma: "latest" }) }, normalized: normalizeError(prisma) })).toContain("Prisma");
    expect(detectStack({ input: { error_output: vite, package_context: deps({ vite: "latest" }) }, normalized: normalizeError(vite) })).toContain("Vite");
    expect(detectStack({ input: { error_output: eslint, package_context: deps({ eslint: "latest" }) }, normalized: normalizeError(eslint) })).toContain("ESLint");
  });

  it("validates MCP tool schemas", () => {
    expect(analyzeErrorInputSchema.safeParse({ error_output: "error TS2307: Cannot find module 'x'" }).success).toBe(true);

    const rememberInput = {
      analysis_id: "analysis_1",
      fingerprint: "moth-1",
      stack: "TypeScript",
      fix_attempted: "Fixed import path",
      verification_command: "pnpm typecheck",
      verification_result: "passed" as const
    };

    expect(rememberFixResultInputSchema.safeParse(rememberInput).success).toBe(true);
    expect(rememberFixResultInputSchema.safeParse({
      ...rememberInput,
      verification_command: undefined
    }).success).toBe(false);
    for (const verification_command of ["not run", "none", " n/a ", "unknown"]) {
      expect(rememberFixResultInputSchema.safeParse({
        ...rememberInput,
        verification_command
      }).success).toBe(false);
    }
    expect(rememberFixResultInputSchema.safeParse({
      ...rememberInput,
      fix_attempted: "   "
    }).success).toBe(false);
    expect(rememberFixResultInputSchema.safeParse({
      ...rememberInput,
      fingerprint: "   "
    }).success).toBe(false);
    expect(rememberFixResultInputSchema.safeParse({
      ...rememberInput,
      stack: "   "
    }).success).toBe(false);
    expect(rememberFixResultInputSchema.safeParse({
      ...rememberInput,
      fix_attempted: "   ",
      notes: "Only notes were provided"
    }).success).toBe(false);
    expect(rememberFixResultInputSchema.safeParse({
      ...rememberInput,
      worked: true
    }).success).toBe(false);
    expect(rememberFixResultInputSchema.safeParse({
      ...rememberInput,
      verification_result: undefined
    }).success).toBe(false);
  });

  it("analyzes an error without memory", async () => {
    const cwd = await tempDir();
    const error = await fixture("typescript-error.txt");
    const output = await analyzeError({
      error_output: error,
      command: "pnpm typecheck",
      cwd,
      package_context: deps({ typescript: "latest" })
    });

    expect(fixBriefSchema.safeParse(output).success).toBe(true);
    expect(output.fingerprint).toMatch(/^moth-/);
    expect(output.stack).toContain("TypeScript");
    expect(output.prior_project_fixes).toEqual([]);
    expect(output.avoid).toEqual([]);

    const second = await analyzeError({
      error_output: error,
      command: "pnpm typecheck",
      cwd,
      package_context: deps({ typescript: "latest" })
    });
    expect(second.analysis_id).toBe(output.analysis_id);
    expect(second.fingerprint).toBe(output.fingerprint);
  });

  it("resolves analyze_error cwd to the project root and writes the analysis registry", async () => {
    const project = await tempProject();
    const nestedCwd = path.join(project, "src", "app");
    await mkdir(nestedCwd, { recursive: true });

    const output = await analyzeError({
      error_output: "src/app.ts:1:1 - error TS2307: Cannot find module '@/x'",
      cwd: nestedCwd,
      package_context: deps({ typescript: "latest" })
    });

    expect(resolveProjectCwd(nestedCwd)).toBe(project);

    const registryRecords = await readRegistryRecords();
    const registryRecord = registryRecords.find((record) => record.analysis_id === output.analysis_id);
    expect(registryRecord).toMatchObject({
      analysis_id: output.analysis_id,
      fingerprint: output.fingerprint,
      project_path: project
    });
  });

  it("remembers a redacted fix result in project-local JSONL memory", async () => {
    const cwd = await tempDir();
    const analysis = await analyzeError({
      error_output: "error TS2307: Cannot find module '@/components/Button'",
      cwd,
      package_context: deps({ typescript: "latest" })
    });

    await rememberFixResult({
      analysis_id: analysis.analysis_id,
      fingerprint: analysis.fingerprint,
      stack: analysis.stack,
      fix_attempted: "Added the missing tsconfig path alias with OPENAI_API_KEY=sk-1234567890abcdefghijkl.",
      verification_command: "pnpm typecheck with Authorization: Bearer abcdefghijklmnopqrstuvwxyz",
      verification_result: "passed",
      notes: "TS2307 module resolution DATABASE_URL=postgres://user:pass@localhost/db"
    });

    const records = await readMemory(cwd);
    expect(records).toHaveLength(1);
    expect(records[0].fix_attempted).toContain("OPENAI_API_KEY=[REDACTED_SECRET]");
    expect(records[0].worked).toBe(true);
    expect(records[0].verification_command).toBe("pnpm typecheck with Authorization: [REDACTED_AUTH_HEADER]");
    expect(records[0].verification_result).toBe("passed");
    expect(records[0].notes).toContain("DATABASE_URL=[REDACTED_DATABASE_URL]");

    const serialized = JSON.stringify(records[0]);
    const rawMemoryFile = await readFile(getMemoryFilePath(cwd), "utf8");
    expect(serialized).not.toContain("sk-1234567890");
    expect(serialized).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(serialized).not.toContain("user:pass");
    expect(rawMemoryFile).not.toContain("sk-1234567890");
    expect(rawMemoryFile).not.toContain("abcdefghijklmnopqrstuvwxyz");
    expect(rawMemoryFile).not.toContain("user:pass");
  });

  it("does not return raw secrets from analyze_error input or legacy memory", async () => {
    const cwd = await tempProject();
    const errorOutput =
      "Error: failed to connect DATABASE_URL=postgres://user:pass@localhost/app Authorization: Bearer abcdefghijklmnopqrstuvwxyz";
    const commandToken = "ghp_1234567890abcdefghijklmnopqrst";
    const openAiKey = "sk-1234567890abcdefghijkl";
    const filePassword = "file-password-secret";
    const vercelToken = "vercel_1234567890abcdefghijklmnopqrst";
    const analysis = await analyzeError({
      error_output: errorOutput,
      command: `pnpm dev --token ${commandToken}`,
      cwd,
      package_context: {
        dependencies: { next: "latest" },
        OPENAI_API_KEY: openAiKey
      },
      relevant_files: [
        {
          path: "src/app.ts",
          excerpt: `password=${filePassword}`
        }
      ],
      environment: {
        VERCEL_TOKEN: vercelToken
      }
    });

    const stripeKey = "sk_live_1234567890abcdefghijklmnop";
    const cookieSecret = "session=legacysecret";
    const githubPat = "github_pat_1234567890abcdefghijklmnopqrstuvwxyz";
    const memoryPath = getMemoryFilePath(cwd);
    await mkdir(path.dirname(memoryPath), { recursive: true });
    await writeFile(
      memoryPath,
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        analysis_id: analysis.analysis_id,
        fingerprint: analysis.fingerprint,
        stack: analysis.stack,
        fix_attempted: `Reconfigured Stripe key ${stripeKey}.`,
        worked: true,
        verification_command: `pnpm test with Cookie: ${cookieSecret}`,
        verification_result: "passed",
        notes: `Legacy note ${githubPat}`
      })}\n`,
      "utf8"
    );

    const output = await analyzeError({
      error_output: errorOutput,
      command: `pnpm dev --token ${commandToken}`,
      cwd,
      package_context: {
        dependencies: { next: "latest" },
        OPENAI_API_KEY: openAiKey
      },
      relevant_files: [
        {
          path: "src/app.ts",
          excerpt: `password=${filePassword}`
        }
      ],
      environment: {
        VERCEL_TOKEN: vercelToken
      }
    });
    const serialized = JSON.stringify(output);

    for (const rawSecret of [
      "postgres://user:pass@localhost/app",
      "user:pass",
      "abcdefghijklmnopqrstuvwxyz",
      commandToken,
      openAiKey,
      filePassword,
      vercelToken,
      stripeKey,
      cookieSecret,
      githubPat
    ]) {
      expect(serialized).not.toContain(rawSecret);
    }
    expect(serialized).toContain("[REDACTED_DATABASE_URL]");
    expect(serialized).toContain("[REDACTED_AUTH_HEADER]");
    expect(serialized).toContain("[REDACTED_SECRET]");
    expect(serialized).toContain("[REDACTED_COOKIE]");
  });

  it("stores failed verification results as worked false", async () => {
    const cwd = await tempDir();
    const analysis = await analyzeError({
      error_output: "error TS2307: Cannot find module '@/components/Button'",
      cwd,
      package_context: deps({ typescript: "latest" })
    });

    await rememberFixResult({
      analysis_id: analysis.analysis_id,
      fingerprint: analysis.fingerprint,
      stack: analysis.stack,
      fix_attempted: "Deleted the unresolved import.",
      verification_command: "pnpm typecheck",
      verification_result: "failed",
      notes: "TS2307 still failed"
    });

    const records = await readMemory(cwd);
    expect(records).toHaveLength(1);
    expect(records[0].worked).toBe(false);
    expect(records[0].verification_command).toBe("pnpm typecheck");
    expect(records[0].verification_result).toBe("failed");
  });

  it("uses the in-process analysis mapping before persisted registry entries", async () => {
    const project = await tempProject();
    const otherProject = await tempProject();
    const analysis = await analyzeError({
      error_output: "error TS2307: Cannot find module '@/components/Button'",
      cwd: project,
      package_context: deps({ typescript: "latest" })
    });

    await appendAnalysisRegistryRecord({
      timestamp: new Date().toISOString(),
      analysis_id: analysis.analysis_id,
      fingerprint: analysis.fingerprint,
      project_path: otherProject
    });

    await rememberFixResult({
      analysis_id: analysis.analysis_id,
      fingerprint: analysis.fingerprint,
      stack: analysis.stack,
      fix_attempted: "Added the missing tsconfig path alias.",
      verification_command: "pnpm typecheck",
      verification_result: "passed"
    });

    expect(await readMemory(project)).toHaveLength(1);
    expect(await readMemory(otherProject)).toHaveLength(0);
  });

  it("uses the persisted registry mapping when in-process analysis state is missing", async () => {
    const project = await tempProject();
    const analysis = await analyzeError({
      error_output: "error TS2307: Cannot find module '@/components/Button'",
      cwd: project,
      package_context: deps({ typescript: "latest" })
    });
    clearAnalysisProjectPathsForTests();

    await rememberFixResult({
      analysis_id: analysis.analysis_id,
      fingerprint: analysis.fingerprint,
      stack: analysis.stack,
      fix_attempted: "Added the missing tsconfig path alias.",
      verification_command: "pnpm typecheck",
      verification_result: "passed"
    });

    const records = await readMemory(project);
    expect(records).toHaveLength(1);
    expect(records[0].analysis_id).toBe(analysis.analysis_id);
  });

  it("falls back to process.cwd() when no analysis mapping exists", async () => {
    const project = await tempProject();
    const originalCwd = process.cwd();

    try {
      process.chdir(project);
      await rememberFixResult({
        analysis_id: "analysis_without_mapping",
        fingerprint: "moth-without-mapping",
        stack: "TypeScript",
        fix_attempted: "Added the missing tsconfig path alias.",
        verification_command: "pnpm typecheck",
        verification_result: "passed"
      });
    } finally {
      process.chdir(originalCwd);
    }

    const records = await readMemory(project);
    expect(records).toHaveLength(1);
    expect(records[0].analysis_id).toBe("analysis_without_mapping");
  });

  it("uses prior successful fixes and lists prior failed fixes in avoid", async () => {
    const cwd = await tempProject();
    const nestedCwd = path.join(cwd, "src", "app");
    await mkdir(nestedCwd, { recursive: true });
    const error = "src/page.tsx:1:1 - error TS2307: Cannot find module '@/components/Button'";
    const first = await analyzeError({
      error_output: error,
      cwd: nestedCwd,
      package_context: deps({ typescript: "latest" })
    });

    await rememberFixResult({
      analysis_id: first.analysis_id,
      fingerprint: first.fingerprint,
      stack: first.stack,
      fix_attempted: "Added the missing tsconfig path alias.",
      verification_command: "pnpm typecheck",
      verification_result: "passed",
      notes: "TS2307 module not found"
    });

    await rememberFixResult({
      analysis_id: first.analysis_id,
      fingerprint: first.fingerprint,
      stack: first.stack,
      fix_attempted: "Deleted the import.",
      verification_command: "pnpm typecheck",
      verification_result: "failed",
      notes: "TS2307 module not found"
    });

    const second = await analyzeError({
      error_output: error,
      cwd: nestedCwd,
      package_context: deps({ typescript: "latest" })
    });

    expect(await readMemory(cwd)).toHaveLength(2);
    expect(second.prior_project_fixes[0].fix_attempted).toBe("Added the missing tsconfig path alias.");
    expect(second.prior_project_fixes[0].verification_command).toBe("pnpm typecheck");
    expect(second.prior_project_fixes[0].verification_result).toBe("passed");
    expect(second.avoid[0].fix_attempted).toBe("Deleted the import.");
    expect(second.avoid[0].verification_command).toBe("pnpm typecheck");
    expect(second.avoid[0].verification_result).toBe("failed");
    expect(second.best_first_fix).toContain("prior successful fix");
    expect(second.confidence).toBeGreaterThan(0.7);
  });

  it("keeps stdout clean and exposes exactly two tools over stdio MCP", async () => {
    const stdoutWrites: string[] = [];
    const stdoutWrite = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: string | Uint8Array) => {
      stdoutWrites.push(Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk));
      return true;
    }) as typeof process.stdout.write);

    const server = createMothServer();
    const input = new PassThrough();
    const output = new PassThrough();
    const harness = createStdioHarness(input, output);

    try {
      await server.connect(new StdioServerTransport(input, output));

      const initialized = await harness.request(1, "initialize", {
        protocolVersion: LATEST_PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: "moth-test", version: "0.0.0" }
      });
      expect(initialized.error).toBeUndefined();
      expect(initialized.result?.serverInfo?.name).toBe("moth");

      harness.notify("notifications/initialized", {});

      const tools = await harness.request(2, "tools/list", {});
      expect(tools.error).toBeUndefined();
      expect(tools.result?.tools.map((tool: { name: string }) => tool.name)).toEqual([
        "analyze_error",
        "remember_fix_result"
      ]);

      const cwd = await tempDir();
      const call = await harness.request(3, "tools/call", {
        name: "analyze_error",
        arguments: {
          error_output: "src/app.ts:1:1 - error TS2307: Cannot find module '@/x'",
          cwd,
          package_context: deps({ typescript: "latest" })
        }
      });
      expect(call.error).toBeUndefined();
      expect(call.result?.isError).not.toBe(true);
      const analysisResult = fixBriefSchema.parse(call.result?.structuredContent);

      const remembered = await harness.request(4, "tools/call", {
        name: "remember_fix_result",
        arguments: {
          analysis_id: analysisResult.analysis_id,
          fingerprint: analysisResult.fingerprint,
          stack: analysisResult.stack,
          fix_attempted: "Fixed the missing path alias.",
          verification_command: "pnpm typecheck",
          verification_result: "passed"
        }
      });
      expect(remembered.error).toBeUndefined();
      expect(remembered.result?.isError).not.toBe(true);
      expect(rememberFixResultOutputSchema.safeParse(remembered.result?.structuredContent).success).toBe(true);

      expect(harness.parseErrors).toEqual([]);
      expect(harness.messages.every((message) => message.jsonrpc === "2.0")).toBe(true);
      expect(stdoutWrites).toEqual([]);
    } finally {
      await server.close();
      input.destroy();
      output.destroy();
      stdoutWrite.mockRestore();
    }
  });
});

async function fixture(name: string): Promise<string> {
  return readFile(new URL(`../src/fixtures/${name}`, import.meta.url), "utf8");
}

async function tempDir(): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), "moth-test-"));
}

async function tempProject(): Promise<string> {
  const project = path.resolve(await tempDir());
  await writeFile(path.join(project, "package.json"), "{}\n", "utf8");
  return project;
}

async function readRegistryRecords(): Promise<Array<{
  timestamp: string;
  analysis_id: string;
  fingerprint: string;
  project_path: string;
}>> {
  const content = await readFile(getAnalysisRegistryPath(), "utf8");
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as {
      timestamp: string;
      analysis_id: string;
      fingerprint: string;
      project_path: string;
    });
}

function deps(dependencies: Record<string, string>): { dependencies: Record<string, string> } {
  return { dependencies };
}

interface JsonRpcMessage {
  jsonrpc: "2.0";
  id?: number;
  method?: string;
  params?: unknown;
  result?: {
    serverInfo?: { name?: string };
    tools?: Array<{ name: string }>;
    isError?: boolean;
    structuredContent?: unknown;
  };
  error?: unknown;
}

function createStdioHarness(input: PassThrough, output: PassThrough): {
  messages: JsonRpcMessage[];
  parseErrors: string[];
  request: (id: number, method: string, params: unknown) => Promise<JsonRpcMessage>;
  notify: (method: string, params: unknown) => void;
} {
  const messages: JsonRpcMessage[] = [];
  const parseErrors: string[] = [];
  const waiters = new Map<number, (message: JsonRpcMessage) => void>();
  let buffer = "";

  output.on("data", (chunk: Buffer | string) => {
    buffer += chunk.toString();

    for (;;) {
      const newline = buffer.indexOf("\n");
      if (newline === -1) {
        break;
      }

      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) {
        continue;
      }

      try {
        const message = JSON.parse(line) as JsonRpcMessage;
        messages.push(message);
        if (typeof message.id === "number") {
          const waiter = waiters.get(message.id);
          if (waiter) {
            waiters.delete(message.id);
            waiter(message);
          }
        }
      } catch (error) {
        parseErrors.push(error instanceof Error ? error.message : String(error));
      }
    }
  });

  return {
    messages,
    parseErrors,
    request: (id, method, params) => {
      input.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
      return waitForMessage(id, messages, waiters);
    },
    notify: (method, params) => {
      input.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`);
    }
  };
}

function waitForMessage(
  id: number,
  messages: JsonRpcMessage[],
  waiters: Map<number, (message: JsonRpcMessage) => void>
): Promise<JsonRpcMessage> {
  const existing = messages.find((message) => message.id === id);
  if (existing) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      waiters.delete(id);
      reject(new Error(`Timed out waiting for JSON-RPC response ${id}`));
    }, 1000);

    waiters.set(id, (message) => {
      clearTimeout(timeout);
      resolve(message);
    });
  });
}
