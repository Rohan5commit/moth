# Moth for OpenCode

Use Moth before fixing errors.

Call `analyze_error` before patching when a command fails or an error log is provided.

Only record verified fix results. Call `remember_fix_result` only after a fix was attempted, a verification command was run, and the result is clearly `passed` or `failed`.

Never record suggestions only.
