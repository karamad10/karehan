# Testing Strategy

Karehan uses layered tests so most changes can be checked quickly without a device or hosted backend.

## Test Layers

| Layer | Location | Goal |
| --- | --- | --- |
| Shared unit tests | `packages/shared/src/**/__tests__` | Roles, validation schemas, shared clients, and pure helpers |
| Mobile unit tests | `apps/mobile/src/**/__tests__` | Auth state, route decisions, theme tokens, and UI primitives |
| Mobile route tests | `apps/mobile/app/**/__tests__` | Screen behavior, form validation, navigation, and route guards |
| Mobile template tests | `apps/mobile/components/**/__tests__` | Starter/template helpers that still ship in the app |
| Test-tool tests | `apps/mobile/test/__tests__`, `packages/shared/src/test/__tests__` | Keep reusable mocks and fixtures trustworthy |
| DB integration tests | `supabase/tests` | RLS, triggers, migrations, and live local Supabase behavior |

## What To Mock

- Mock Supabase in unit tests; use `apps/mobile/test/supabase.ts`.
- Mock auth context in screen tests; use `apps/mobile/test/auth.tsx`.
- Mock users, sessions, and profile rows with `apps/mobile/test/fixtures.ts`.
- Use real Zod schemas in form tests so UI validation matches production behavior.
- Use local Supabase only in `supabase/tests`.

## Coverage Priorities

1. Auth and onboarding state transitions.
2. Form validation and submitted payloads.
3. Role-specific routing and screen access.
4. Supabase client/storage wiring.
5. Shared validation schemas and role constraints.
6. RLS and database-trigger behavior.

## Naming Conventions

- Keep tests near the code they protect in `__tests__`.
- Use `*.test.ts` for pure TypeScript.
- Use `*.test.tsx` when rendering React components.
- Prefer behavior names: `shows server errors`, `routes employers to dashboard`.
