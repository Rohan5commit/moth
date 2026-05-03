---
name: moth-debug-first-fix
description: Analyze an error before editing code. Use when Codex is about to fix a failing test, build, typecheck, lint, runtime error, stack trace, or MCP-provided error log and should identify the likely cause, evidence, first fix, and verification step before patching.
---

# Moth Debug First Fix

## Workflow

1. Capture the exact failing command, error output, package context, and the smallest relevant file excerpts.
2. Redact secrets before storing, quoting, or sending the error anywhere.
3. Call `analyze_error` when available. Treat its `likely_cause`, `best_first_fix`, `avoid`, and `confidence` as a starting brief, not certainty.
4. If context is missing, gather only the narrow missing context named by the brief.
5. Patch the smallest code surface that explains the key error line.
6. After applying a fix and running verification, call `remember_fix_result` only when the result clearly passed or failed.

## Guardrails

- Do not start with a broad refactor.
- Do not scan the whole repository unless the user explicitly asks.
- Do not treat Moth confidence as proof.
- Do not call `remember_fix_result` for suggestions, skipped changes, missing verification, ambiguous results, or guesses.
- Do not record full sensitive logs in memory.
