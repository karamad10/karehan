# Local Testing Runbook

Use this when you want to verify changes before opening a PR.

## 1. Check Node and pnpm

```bash
node --version
corepack enable
pnpm --version
```

Use Node 22 or newer. The pinned package manager is in the root `package.json`.

## 2. Install dependencies

```bash
pnpm install
```

## 3. Run fast checks

```bash
pnpm check:env
pnpm check:readmes
pnpm --filter @karehan/shared test
pnpm --filter @karehan/mobile test
```

## 4. Run full local checks

```bash
pnpm -r typecheck
pnpm -r lint
pnpm test:coverage
```

## 5. Run database integration tests

Start Supabase first:

```bash
pnpm dlx supabase start
pnpm dlx supabase status
```

Then export the local values and run:

```bash
export SUPABASE_URL=http://127.0.0.1:54321
export SUPABASE_ANON_KEY=<anon key from supabase status>
pnpm test:db
```

## Common Problems

- `pnpm: command not found` — run `corepack enable`, then open a fresh shell.
- Native test imports fail — check `apps/mobile/jest.config.js` transform allow-list.
- Database tests fail immediately — confirm Docker and local Supabase are running.
