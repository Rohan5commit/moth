# Moth Lifecycle

Use Moth when a command fails or an error log is provided.

Call `analyze_error` before patching.

Call `remember_fix_result` only after a fix was attempted, a verification command was run, and the result is clearly `passed` or `failed`.

Never call `remember_fix_result` for suggestions only, unapplied changes, missing verification, ambiguous results, or guesses.
