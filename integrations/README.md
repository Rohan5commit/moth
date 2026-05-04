# Moth Integrations

All integrations start the same Moth MCP server binary:

```bash
npx -y @stfade/moth moth-mcp
```

| Client | Status |
| --- | --- |
| Codex | Plugin-ready |
| Claude Code | Plugin-ready |
| Cursor | Plugin-ready scaffold |
| Gemini CLI | Extension-ready |
| Gemini Antigravity | MCP config-ready |
| OpenCode | MCP config-ready |
| Generic MCP | Config-ready |

Marketplace and plugin wrappers contain metadata, MCP config, skills, or rules only. No client-specific core logic exists, and no wrapper imports from `src/` or forks the MCP server.

Use `analyze_error` before fixing. Call `remember_fix_result` only after a fix was attempted, a verification command was run, and the result is clearly passed or failed.
