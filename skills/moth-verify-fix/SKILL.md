---
name: moth-verify-fix
description: Verify bug fixes with the smallest relevant command. Use after patching a test, build, typecheck, lint, runtime, framework, or package error and before recording whether a Moth-analyzed fix worked.
---

# Moth Verify Fix

## Command Choice

Choose the narrowest command that can disprove the fix:

1. Original reproduction command when available.
2. Focused test for the changed module or failing case.
3. Typecheck for TypeScript type errors.
4. Lint for ESLint or formatting-rule failures.
5. Build only when the issue is build-time or no narrower check exists.

## Workflow

1. Run the smallest command that covers the changed behavior.
2. If it fails, use the new output as the next Moth error context instead of guessing.
3. If it passes, consider one broader command only when the change touched shared behavior.
4. Follow the verified memory lifecycle: `analyze_error` -> apply/attempt fix -> run verification command -> call `remember_fix_result` with `verification_command` and `verification_result`.
5. Call `remember_fix_result` with the exact fix attempted, the concrete verification command that actually ran, and `verification_result` of `passed` or `failed`.

## Guardrails

- Do not call a fix successful without a relevant command or reproduction result.
- Do not call `remember_fix_result` for suggestions, unapplied changes, missing verification, ambiguous results, or guesses.
- Do not call `remember_fix_result` unless a fix/change was actually attempted, the verification command was actually run, and verification produced a clear pass or failure.
- Do not run unrelated expensive checks first.
- Do not record secrets or full sensitive logs in fix memory.
