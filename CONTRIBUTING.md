# Contributing to @sunbrook/sdk

Thanks for helping improve the Sunbrook TypeScript SDK. This repository is
public; partners read the README and the changelog, so keep both accurate.

## Development setup

```sh
npm ci
npm run lint
npm run build && npm test
```

Node.js 20 or 22 is required (see `SUPPORT.md`). Tests use Vitest and live in
`tests/`; new public functions in `src/` need at least one test.

## Pull requests

- Branch from `main`; name branches `feat/...`, `fix/...`, `docs/...` or `chore/...`.
- Use a conventional title (`feat(client): ...`, `fix(retries): ...`, `docs: ...`).
- Add a `CHANGELOG.md` line under "Unreleased" for anything a partner would notice.
- Do not commit `dist/`; it is built during release.

## Review and merge

1. Request review from `@sunbrook-eng/dtc-digital`. `main` needs **two approving
   reviews from code owners** (see `.github/CODEOWNERS`) before it can be merged.
2. CI runs on every pull request. `ci/typecheck`, `ci/unit-tests` and `ci/lint`
   must be green; `ci/integration-tests` is informational.
3. Maintainers squash-merge feature and docs PRs. Release PRs are merged
   fast-forward by the release captain (see `RELEASE.md`).

### "Merging is blocked"

This is almost always one of:

- fewer than two code-owner approvals, or a review still in "Changes requested"
  (ask the reviewer to re-review);
- the branch is out of date with `main` (click **Update branch** and wait for CI).

Ask in `#sdk-maintainers` before anyone uses an admin merge.
