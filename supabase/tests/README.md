# Supabase Tests

Database integration tests live here.

These tests are intended to run against a local Supabase stack and verify policies, roles, and database behavior.

Use `pnpm test:db` from the repo root for integration tests. Root coverage intentionally skips this workspace so local coverage does not require a running database.
