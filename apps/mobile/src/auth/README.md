# Mobile Auth

Authentication state and actions live here.

- `AuthProvider.tsx` connects Supabase auth to React state.
- `deriveStatus.ts` converts raw auth state into route-friendly status.
- `socialSignIn.ts` maps social buttons to Supabase providers.
- `useAuth.ts` reads the auth context.
