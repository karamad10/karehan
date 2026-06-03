# Karehan Shared

Shared TypeScript utilities for Karehan apps.

## Commands

```bash
pnpm test
pnpm test:watch
pnpm test:coverage
pnpm lint
pnpm typecheck
```

## Structure

- `src/roles.ts` defines role constants and types.
- `src/validation.ts` defines shared Zod schemas.
- `src/supabase.ts` creates typed Supabase clients.
- `src/database.types.ts` contains generated database types.
- `src/test` contains local helpers for package tests.
