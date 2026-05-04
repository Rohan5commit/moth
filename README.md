# Moth

Moth is a lightweight TypeScript MCP server for source-backed bug-fix analysis and verified project-local fix memory.

Moth receives error output through MCP, redacts likely secrets, normalizes the error, detects the likely stack, checks project-local fix memory, and returns a structured fix brief. It does not edit code, run shell commands, crawl repositories, start watchers, or require a backend database.

## Install

Install globally:

```bash
npm install -g @stfade/moth
moth-mcp
```

Or run directly:

```bash
npx -y @stfade/moth moth-mcp
```

## Generic MCP Config

```json
{
  "mcpServers": {
    "moth": {
      "command": "npx",
      "args": ["-y", "@stfade/moth", "moth-mcp"]
    }
  }
}
```

The root `.mcp.json` adds startup and tool timeouts for clients that support them.

## Codex Plugin

The package includes a Codex plugin manifest at `.codex-plugin/plugin.json`. It references:

- skills: `./skills/`
- MCP config: `./.mcp.json`

The plugin starts the same npm binary:

```bash
npx -y @stfade/moth moth-mcp
```

## Client Examples

Codex:

```json
{
  "mcpServers": {
    "moth": {
      "command": "npx",
      "args": ["-y", "@stfade/moth", "moth-mcp"],
      "startup_timeout_sec": 20,
      "tool_timeout_sec": 60
    }
  }
}
```

Claude Code:

```json
{
  "mcpServers": {
    "moth": {
      "command": "npx",
      "args": ["-y", "@stfade/moth", "moth-mcp"]
    }
  }
}
```

Cursor:

```json
{
  "mcpServers": {
    "moth": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@stfade/moth", "moth-mcp"]
    }
  }
}
```

Gemini CLI:

```json
{
  "mcpServers": {
    "moth": {
      "command": "npx",
      "args": ["-y", "@stfade/moth", "moth-mcp"]
    }
  }
}
```

Gemini Antigravity:

```json
{
  "mcpServers": {
    "moth": {
      "command": "npx",
      "args": ["-y", "@stfade/moth", "moth-mcp"]
    }
  }
}
```

OpenCode:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "moth": {
      "type": "local",
      "command": ["npx", "-y", "@stfade/moth", "moth-mcp"],
      "enabled": true
    }
  }
}
```

Short client-specific examples are also available under `integrations/`.

## Tools

`analyze_error` analyzes provided error output before a fix is attempted. It returns an `analysis_id`, `fingerprint`, detected `stack`, likely cause, best first fix, verification guidance, prior successful project fixes, failed fixes to avoid, and confidence.

`remember_fix_result` records verified fix memory. It accepts an `analysis_id`, `fingerprint`, `stack`, the fix attempted, verification command, and a clear `passed` or `failed` verification result.

## Verified Memory Lifecycle

Use `remember_fix_result` only after a real fix attempt and a real verification run:

```txt
analyze_error
-> apply/attempt fix
-> run verification command
-> call remember_fix_result with verification_command and verification_result
```

Call `remember_fix_result` only after:
1. a fix was attempted
2. verification command was run
3. result is clearly passed or failed

Do not call `remember_fix_result` after only receiving a suggestion, without a verification command, or when the result is ambiguous.

## Local Memory

Project-local verified fix memory is stored at:

```txt
.moth/fix-memory.jsonl
```

Moth may also write an analysis registry outside the project so `analysis_id` can be mapped back to the project path after an MCP server restart:

```txt
Windows: %LOCALAPPDATA%\Moth\analysis-registry.jsonl
Other platforms: ~/.moth/analysis-registry.jsonl
```

`analyze_error` may update only this Moth-owned registry metadata. `remember_fix_result` is the only tool that writes project-local fix memory.

## Safety

- Moth is read-only by default.
- Moth redacts likely secrets before analysis, logging, or memory writes.
- Moth does not modify source code.
- Moth does not execute shell commands.
- Moth does not require external services for the MVP.
