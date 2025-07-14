# Release Process

1. Prepare a release PR updating `package.json` and `CHANGELOG.md`.
2. Merge release PRs fast-forward onto `main` so the PR head SHA equals the tagged commit SHA.
3. Tag the commit with a lightweight tag (`vX.Y.Z`) and verify the `cd/npm-publish` commit status reports `success`.
4. Publish the GitHub Release notes grouping Features, Fixes, Dependencies, and Contributors.
