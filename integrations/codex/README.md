# Moth for Codex

Moth is plugin-ready for Codex at the package root:

```txt
.codex-plugin/plugin.json
.mcp.json
skills/
```

MCP command:

```bash
npx -y @stfade/moth moth-mcp
```

This directory keeps compatibility copies of the Codex manifest, MCP config, and skills for review or client-specific packaging. The canonical plugin wrapper remains the package root.

Lifecycle rule:

```txt
Use analyze_error before fixing.
Call remember_fix_result only after a fix was attempted, a verification command was run, and the result is clearly passed or failed.
Never call remember_fix_result for suggestions only.
```
