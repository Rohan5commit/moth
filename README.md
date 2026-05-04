# Moth

Moth is a lightweight TypeScript MCP server for source-backed bug-fix analysis and verified project-local fix memory.

It receives error output through MCP, redacts likely secrets, normalizes the error, detects the likely stack, checks local fix memory, and returns a structured fix brief. Moth does not edit code, run shell commands, crawl repositories, start watchers, or require a backend database.

## Install

Run directly:

```bash
npx -y @stfade/moth moth-mcp
```

Or install globally:

```bash
npm install -g @stfade/moth
moth-mcp
```

## Supported Clients

- [Codex](integrations/codex/README.md)
- [Claude Code](integrations/claude-code/README.md)
- [Cursor](integrations/cursor/README.md)
- [Gemini CLI](integrations/gemini-cli/README.md)
- [Gemini Antigravity](integrations/gemini-antigravity/README.md)
- [OpenCode](integrations/opencode/README.md)
- [Generic MCP](integrations/generic/README.md)

All wrappers call the same npm package and binary:

```bash
npx -y @stfade/moth moth-mcp
```

The Codex plugin wrapper lives at:

```txt
integrations/codex/
```

## Tools

`analyze_error` analyzes provided error output before a fix is attempted. It accepts `error_output`, plus optional `command`, `cwd`, `package_context`, `relevant_files`, and `environment`. It returns an `analysis_id`, `fingerprint`, detected `stack`, likely cause, best first fix, verification guidance, prior successful project fixes, failed fixes to avoid, and confidence.

`remember_fix_result` records verified fix memory. It accepts an `analysis_id`, `fingerprint`, `stack`, `fix_attempted`, `verification_command`, `verification_result` of `passed` or `failed`, and optional `notes`. It rejects a public `worked` input and derives `worked` from `verification_result`.

## Verified Memory Lifecycle

Use `remember_fix_result` only after a real fix attempt and a real verification run:

```txt
analyze_error
-> apply/attempt fix
-> run verification command
-> call remember_fix_result with verification_command and verification_result
```

Do not call `remember_fix_result` after only receiving a suggestion, without a verification command, or when the result is ambiguous.

## Local Memory

Project-local verified fix memory is stored at:

```txt
.moth/fix-memory.jsonl
```

Moth may also write Moth-owned analysis registry metadata outside the project so `analysis_id` can be mapped back to the project path after an MCP server restart. `remember_fix_result` is the only tool that writes project-local fix memory.

## Safety

- Moth is read-only by default.
- Moth redacts likely secrets before analysis, logging, or memory writes.
- Moth does not modify source code.
- Moth does not execute shell commands.
- Moth does not require external services for the MVP.
