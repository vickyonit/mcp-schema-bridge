# Guides & Target Picker

Pick the guide that matches how you use MCP. Every recipe is backed by runnable examples in [`examples/`](../examples/).

| You are… | Your problem | Guide |
|---|---|---|
| **MCP server builder** | "Will my tools work in Gemini, OpenAI, and Claude?" | [Check your MCP server (CI)](guides/server-builders.md) |
| **MCP client / agent builder** | "Some servers' tools get 400s or silently ignore constraints." | [Normalize in your agent loop](guides/client-builders.md) |
| **MCP end user** | "A server I installed breaks my app, and I can't change either." | [Fix a server with the proxy](guides/proxy.md) |
| **Framework author** | "How do I cache normalized tools, manage budgets, and handle drift?" | [For framework authors](framework-authors.md) |

## Which target should I use?

Pick the target that matches the model API your app sends tools to:

| Your app sends tools to… | `--target` / `Target` |
|---|---|
| Gemini (`gemini-cli`, `google-genai` `parameters_json_schema`, Vertex / AI Studio) | `gemini-json` |
| OpenAI with strict function tools (Structured Outputs, Agents SDK default, Responses API) | `openai-strict` |
| OpenAI with `strict: false` | `openai` |
| Claude with `strict: true` tools | `anthropic-strict` |
| Claude (standard tools) | `anthropic` |

Not sure? Run `mcp-schema-bridge check` without `--target` to test all five side by side, or try them in the [Playground](https://vickyonit.github.io/mcp-schema-bridge/playground/).

## Next

- New here? Start with the [Quickstart](quickstart.md).
- Wondering if you can just write a 50-line script? Read [Why not write your own normalizer?](why-mcp-schema-bridge.md).
- Need exact function signatures or CLI flags? See the [API & CLI reference](reference/api.md).
