# Scripts

Repo-local utility scripts live here.

These scripts are intentionally dependency-light and run with plain Node so they can help diagnose the workspace before `pnpm install` succeeds.

## Commands

```bash
node scripts/check-readmes.js
node scripts/check-env.js
node scripts/workspace-summary.js
```

Prefer adding small diagnostics here when the check does not belong to one app or package.
