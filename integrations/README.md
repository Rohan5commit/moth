# Moth Integrations

All integrations start the same Moth MCP server binary:

```bash
npx -y @stfade/moth moth-mcp
```

These files are lightweight client configuration examples. They do not contain or fork Moth logic.

Use `analyze_error` before fixing.
Call `remember_fix_result` only after:
1. a fix was attempted
2. verification command was run
3. result is clearly passed or failed

Do not call `remember_fix_result` after only receiving a suggestion.
