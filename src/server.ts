#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { analyzeErrorInputSchema } from "./schemas/analyze-error.schema.js";
import { fixBriefSchema } from "./schemas/fix-brief.schema.js";
import {
  rememberFixResultInputSchema,
  rememberFixResultOutputSchema
} from "./schemas/remember-fix-result.schema.js";
import { redactUnknown } from "./core/redact.js";
import { analyzeError } from "./tools/analyze-error.js";
import { rememberFixResult } from "./tools/remember-fix-result.js";

export function createMothServer(): McpServer {
  const server = new McpServer({
    name: "moth",
    version: "0.1.0"
  });

  server.registerTool(
    "analyze_error",
    {
      title: "Analyze Error",
      description: "Analyze provided error output and return a deterministic project-local fix brief.",
      inputSchema: analyzeErrorInputSchema.shape,
      outputSchema: fixBriefSchema.shape
    },
    async (args) => {
      const output = await analyzeError(args);
      return {
        content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        structuredContent: output
      };
    }
  );

  server.registerTool(
    "remember_fix_result",
    {
      title: "Remember Fix Result",
      description:
        "Record verified project-local fix memory only after a fix/change was actually attempted, the verification command was actually run, and the result is clearly passed or failed.",
      inputSchema: rememberFixResultInputSchema.shape,
      outputSchema: rememberFixResultOutputSchema.shape
    },
    async (args) => {
      const output = await rememberFixResult(args);
      return {
        content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
        structuredContent: output
      };
    }
  );

  return server;
}

async function main(): Promise<void> {
  const server = createMothServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

function isMainModule(): boolean {
  return Boolean(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href);
}

if (isMainModule()) {
  main().catch((error) => {
    console.error(redactErrorForLogging(error));
    process.exit(1);
  });
}

function redactErrorForLogging(error: unknown): unknown {
  if (error instanceof Error) {
    return redactUnknown({
      name: error.name,
      message: error.message,
      stack: error.stack
    });
  }

  return redactUnknown(error);
}
