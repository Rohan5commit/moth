# AGENTS.md – Moth

## Overview

- TypeScript/Node.js MCP server.
- Main goal: receive an error log through MCP and return a structured, source-backed fix brief.
- Moth v0.1 is a lightweight Skill + MCP plugin for validating project-local bug-fix workflows.
- Keep the MVP small, explicit, and deterministic.
- Do not build autonomous code editing, crawlers, vector DB, sandbox, backend service, or background watchers unless requested.
- Moth is read-only by default.

## Environment

- Package manager: `pnpm`.
- Local dev should start the MCP server.
- Prefer simple scripts:
  - `pnpm dev`
  - `pnpm build`
  - `pnpm test`
- Use environment variables only for optional providers.
- Never require external services for the first working MVP.
- Local project memory should use:

```txt
.moth/fix-memory.jsonl
```

## Testing

* Unit tests should cover:

  * secret redaction
  * error normalization
  * fingerprint generation
  * stack/framework detection
  * local memory read/write
  * prior successful fix matching
  * prior failed fix avoidance
  * fix brief generation
  * MCP tool input/output schema
* A commit must leave the test suite green.
* Use fixtures for common errors:

  * Next.js
  * TypeScript
  * Prisma
  * Vite
  * ESLint

## Coding Conventions

* Use TypeScript.
* Prefer simple, readable, deterministic code.
* File names are kebab-case.
* Keep modules small and focused.
* Avoid premature abstractions.
* Prefer explicit schemas for MCP tool inputs and outputs.
* Do not hide important behavior behind agents or implicit side effects.
* Suggested structure:

```txt
src/
  server.ts
  tools/
    analyze-error.ts
    remember-fix-result.ts
  core/
    redact.ts
    normalize-error.ts
    fingerprint.ts
    detect-stack.ts
    memory-store.ts
    match-memory.ts
    build-brief.ts
  schemas/
    analyze-error.schema.ts
    remember-fix-result.schema.ts
    fix-brief.schema.ts
    fix-memory-record.schema.ts
  skills/
    moth-debug-first-fix.md
    moth-source-backed-research.md
    moth-verify-fix.md
  fixtures/
```

## MCP Scope

Implement two MCP tools:

### `analyze_error`

Primary tool.

`analyze_error` accepts:

* `error_output`
* optional `command`
* optional `cwd`
* optional `package_context`
* optional `relevant_files`
* optional `environment`

It returns:

* `analysis_id`
* `fingerprint`
* `stack`
* `likely_cause`
* `best_first_fix`
* `verification`
* `prior_project_fixes`
* `avoid`
* `confidence`

Behavior:

* redact secrets first
* normalize the error
* extract key error lines
* infer stack/library/framework if possible
* generate stable fingerprint
* read `.moth/fix-memory.jsonl` if it exists
* use similar successful fixes to improve `best_first_fix`
* use similar failed fixes to populate `avoid`
* continue normally if no memory exists
* do not modify source code

### `remember_fix_result`

Feedback/memory tool.

`remember_fix_result` accepts:

* `analysis_id`
* `fingerprint`
* `stack`
* `fix_attempted`
* `verification_command`
* `verification_result` (`passed` or `failed`)
* optional `notes`

Behavior:

* validate required fields
* may be called automatically only after a fix was applied and verification clearly passed or failed
* must NOT be called if:
  * Only a fix was suggested but not applied
  * Agent did not actually apply the fix
  * Verification command was not run
  * The result of the verification is ambiguous
* derive stored `worked` from `verification_result`
* if `verification_result` is `failed`, record the new error/failure output in `notes`
* create `.moth/` if missing
* append one JSON object per line to `.moth/fix-memory.jsonl`
* include timestamp
* include `verification_command` and `verification_result`
* redact before writing
* do not analyze
* do not modify source code
* do not call `analyze_error`

## MCP SDK

Use the official Model Context Protocol TypeScript SDK.
Prefer the stable v1.x SDK for the MVP.
Start with stdio transport and two tools:

* `analyze_error`
* `remember_fix_result`

Do not use experimental SDK APIs unless explicitly needed.
SDK URL: [https://github.com/modelcontextprotocol/typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk)

## Safety

* Moth is read-only by default.
* Never modify user files automatically.
* Never run shell commands silently.
* Never expose `.env` values, API keys, tokens, database URLs, or auth headers.
* Always redact likely secrets before logging, searching, storing, or sending data to any model/provider.
* Do not execute shell commands that include untrusted user input.
* Do not scan the whole repo automatically.
* Only use explicitly provided context such as package info, command, error output, config excerpts, or relevant file excerpts.
* `.moth/fix-memory.jsonl` may store bug/fix metadata, but should not store secrets or full sensitive logs.

## Example Tasks

* "Create the initial MCP server with analyze_error and remember_fix_result tools."
* "Add secret redaction for common API keys and .env values."
* "Implement stable fingerprint generation from normalized error output."
* "Implement project-local fix memory using .moth/fix-memory.jsonl."
* "Make analyze_error use prior successful fixes and avoid prior failed fixes."
* "Add fixture-based tests for Next.js, TypeScript, Prisma, Vite, and ESLint errors."
* "Create concise skill files for debug-first, source-backed research, and fix verification."
