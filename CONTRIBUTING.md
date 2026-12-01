# Contributing

Thanks for helping! Whether it's your first open-source contribution or your hundredth, we want
contributing to `mcp-schema-bridge` to be straightforward.

This project is strict about two things: **test-driven development** and **evidence for provider
rules**.

## Ground rules

1. **TDD.** Write the failing test (or corpus case) first, run it, watch it fail, then make it pass.
   Commit the test together with the code. Refactors go in separate commits.
2. **One logical change per commit**, using [Conventional Commits](https://www.conventionalcommits.org/)
   (e.g. `feat:`, `fix:`, `docs:`, `corpus:`, `rules:`, `ci:`). Your PR title must also follow
   Conventional Commits.
3. **DCO.** Sign off every commit (`git commit -s`). By signing off you certify the
   [Developer Certificate of Origin](https://developercertificate.org/). If you forget, amend with
   `git commit --amend -s` before pushing.
4. **Never hand-type provider facts** into code or docs. Provider behaviour lives in `rules/*.json`,
   each row with `evidence`, `source_url` and `verified_on`.
5. **Keep Python and TypeScript in parity.** Behavioural changes must be implemented and tested in
   both `python/` and `typescript/` (verified in CI by `differential-fuzz`).

## Quick start (Fork & PR)

1. Fork the repository on GitHub and clone your fork:
   ```bash
   git clone git@github.com:<your-username>/mcp-schema-bridge.git
   cd mcp-schema-bridge
   git remote add upstream https://github.com/vickyonit/mcp-schema-bridge.git
   ```
2. Create a feature branch from `main`:
   ```bash
   git checkout -b fix/my-change
   ```
3. Make your changes, run the checks below, and commit with `-s`:
   ```bash
   git commit -s -m "fix(openai): handle nullable enum"
   ```
4. Push to your fork and open a Pull Request against `main`.

## Local development & checks

### Python (`python/`)

Requires Python 3.11+ and [`uv`](https://docs.astral.sh/uv/).

```bash
cd python
uv sync --locked
uv run pytest
uv run ruff check && uv run ruff format --check . && uv run pyright
```

### TypeScript (`typescript/`)

Requires Node.js 22+ and [`pnpm`](https://pnpm.io/).

```bash
cd typescript
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck && pnpm lint && pnpm build
```

### Rules & README matrix sync

If you edit `rules/*.json`, sync the packaged copies and the README support matrix from the repo root:

```bash
uv run --script scripts/sync_rules.py
uv run --script scripts/gen_matrix.py
```

### Docs site (`site/`)

If you edit `docs/` or `site/`:

```bash
cd site
pnpm install --frozen-lockfile
pnpm test && pnpm build
```

## Adding a corpus case

See [docs/contributing-corpus.md](docs/contributing-corpus.md).

## Updating a provider rule

Open a [Provider drift](https://github.com/vickyonit/mcp-schema-bridge/issues/new?template=provider-drift.yml)
issue with the request/response that shows the new behaviour, then update the row in
`rules/<target>.json` (including `evidence` and `verified_on`), run `scripts/sync_rules.py` and
`scripts/gen_matrix.py`, and regenerate goldens in a separate `corpus:` commit.

## Questions & security

- **Questions or ideas:** Start a thread in [GitHub Discussions](https://github.com/vickyonit/mcp-schema-bridge/discussions).
- **Security vulnerabilities:** Please do **not** open a public issue; see [SECURITY.md](SECURITY.md).
- **First-time contributors:** Look for issues labeled [`good first issue`](https://github.com/vickyonit/mcp-schema-bridge/labels/good%20first%20issue) or [`help wanted`](https://github.com/vickyonit/mcp-schema-bridge/labels/help%20wanted).
