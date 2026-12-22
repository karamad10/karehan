# TalentSouq monorepo: house rules

## Every pull request ships with tests

Any PR or feature that changes code also adds or updates a test that would fail without the change. CI enforces it with the `tests-included` check (`scripts/tests-included.mjs`), which is required to merge.

Pick the test that matches the change:

| Change | Test |
|---|---|
| Edge Function | contract test in `supabase/tests/functions/` (+ unit test for `_shared` helpers) |
| Migration, RLS, trigger | integration test in `supabase/tests/` (and the RLS matrix for a new table) |
| Admin page or action | Playwright test in `apps/admin/e2e/` |
| Mobile screen or flow | Jest test next to the code, and a Maestro flow in `apps/mobile/e2e/maestro/` for a user journey |
| Pure helper | `*.test.ts` beside it |

Docs, config, translations and generated types alone need no test. If a code change truly can't be tested, add the `no-tests-needed` label and say why in the PR.

`scripts/coverage-guard.mjs` separately checks that every screen, page, function and table has a test entry.
