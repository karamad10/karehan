# Mobile Test Tools

Reusable local testing helpers live here.

- `render.tsx` exports `renderWithProviders` with safe area, React Query, theme, and mock auth providers.
- `auth.tsx` exports `createMockAuthValue` and `MockAuthProvider`.
- `fixtures.ts` exports mock users, sessions, and profile rows.
- `forms.ts` exports small React Native Testing Library interaction helpers.
- `router.ts` exports lightweight Expo Router mocks.
- `supabase.ts` exports local Supabase auth/query mocks.

Use these helpers in new tests to avoid copy-pasted provider and Supabase setup.
