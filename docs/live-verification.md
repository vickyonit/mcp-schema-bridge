# Evidence & live verification

Model providers change their undocumented JSON Schema limits without notice. Instead of guessing, every rule in `rules/*.json` carries an explicit evidence type and verification date so you know what has been observed live versus cited from docs.

## How we know rules are accurate

| Evidence | Meaning |
|---|---|
| `recorded` / `probe` | Observed directly against the live API by `scripts/record_verdicts.py` and `scripts/probe.py` (stored in `corpus/verdicts/` and `evidence/probes/`). |
| `doc` | Cited from official provider documentation (`source` URL in the rule file). |
| `reported` | Observed and reported by the community; not yet live-probed in CI. |
| `assumed` | Conservative default where nothing is documented. |

### Current verification status (2026-11-26)

- **Gemini (`gemini-json`)**: Acceptance probes and enforcement probes on `gemini-3.5-flash-lite` and `gemini-2.5-flash`, plus raw and normalized verdicts across all 116 corpus tools.
- **OpenAI and Anthropic**: Backed by official documentation and community reports today. The verification scripts support both providers, and contributions of recorded verdicts are welcome.

---

## For maintainers & contributors

Contributors never need API keys: verdicts are committed to the repository and offline tests (`python/tests/test_verdicts.py`) validate against them.

Maintainers can re-record live verdicts with:

```bash
GEMINI_API_KEY=... uv run --script scripts/probe.py --target gemini-json --model gemini-3.5-flash-lite
GEMINI_API_KEY=... uv run --script scripts/record_verdicts.py --target gemini-json --model gemini-3.5-flash-lite
uv run --script scripts/record_verdicts.py --target gemini-json --model gemini-3.5-flash-lite --check  # drift only
```

### Cost and safety

- One verdict run sends 2 requests per corpus tool (~232 requests total) with forced tool calls and small `max_tokens`. One probe run sends ~220 requests.
- Always use dedicated API keys with **hard spend caps** set in the provider console.
- The nightly workflow (`.github/workflows/nightly-verdicts.yml`) runs only on `main` inside the protected `live-verification` environment, never runs on pull requests, and can be disabled with `LIVE_ENABLED=false`.
- Recorded error messages are scrubbed of request IDs, organization IDs, and long tokens before being written.
