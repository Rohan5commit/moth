# Moth

Moth is a lightweight TypeScript MCP server for deterministic, project-local error analysis and verified fix memory.

## Usage Lifecycle

Use `remember_fix_result` only after a real fix attempt and a real verification run:

```txt
analyze_error
-> apply/attempt fix
-> run verification command
-> call remember_fix_result with verification_command and verification_result
```

Agents must not call `remember_fix_result` when only a fix was suggested, no fix/change was attempted, the verification command was not run, the result is ambiguous, or the agent is guessing whether the fix worked.

Agents may call `remember_fix_result` only when a fix/change was actually attempted, a verification command was actually run, and the result is unambiguously `passed` or `failed`.

`analyze_error` may write Moth-owned analysis registry metadata outside the project so later verified memory writes can target the correct project after an MCP server restart. It does not write project-local fix memory. `remember_fix_result` is the only writer to `.moth/fix-memory.jsonl`.
