## Summary

<!-- Describe what this PR changes and why. -->

Fixes #

## Type of change

- [ ] Bug fix (`fix:`)
- [ ] New feature (`feat:`)
- [ ] Provider rule update (`rules:` / `corpus:`)
- [ ] Documentation (`docs:`)
- [ ] Refactor / chore / CI (`refactor:`, `chore:`, `ci:`)

## Checklist

- [ ] PR title follows [Conventional Commits](https://www.conventionalcommits.org/)
- [ ] Commits are signed off with `git commit -s` ([DCO](https://developercertificate.org/))
- [ ] Tests / corpus cases added or updated (TDD: failing test before fix)
- [ ] Ran Python checks (`cd python && uv run pytest && uv run ruff check && uv run ruff format --check . && uv run pyright`)
- [ ] Ran TypeScript checks (`cd typescript && pnpm test && pnpm typecheck && pnpm lint && pnpm build`)
- [ ] If `rules/` changed, synced copies & README matrix (`uv run --script scripts/sync_rules.py` and `uv run --script scripts/gen_matrix.py`)
- [ ] If `docs/` or `site/` changed, verified site build (`cd site && pnpm test && pnpm build`)
