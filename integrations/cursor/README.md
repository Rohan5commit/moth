# Moth for Cursor

Requirement: Node.js with npm/npx available.

MCP command:

```bash
npx -y @stfade/moth moth-mcp
```

`.cursor/mcp.json` snippet:

```json
{
  "mcpServers": {
    "moth": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@stfade/moth", "moth-mcp"]
    }
  }
}
```

Lifecycle rule:

```txt
Use analyze_error before fixing.
Call remember_fix_result only after:
1. a fix was attempted
2. verification command was run
3. result is clearly passed or failed
```

Do not call `remember_fix_result` after only receiving a suggestion.
