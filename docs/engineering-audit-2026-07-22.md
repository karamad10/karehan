# Engineering audit — 2026-07-22

## Current health

- TypeScript passes in the mobile app, admin app, shared package, and Supabase tests.
- Lint passes in every package that defines a lint task.
- All unit tests pass, including the encrypted-session tests added during remediation.
- All 28 Supabase integration tests pass against the isolated local stack.
- The safe unauthenticated admin Playwright flow passes with an automatically managed Next server.
- Expo Doctor passes all 21 SDK 56 checks.
- No committed production secrets were found in the repository sweep.
- Admin credential and mutation E2E cases remain opt-in so CI cannot modify production data.

## Completed in this sweep

- Removed an ignored TypeScript override and aligned the Supabase test config with its declared compiler version.
- Updated Expo SDK 56 dependencies to their compatible patch versions.
- Added the required `expo-system-ui` package for `userInterfaceStyle` configuration.
- Changed the local Expo plugin to use the supported `expo/config-plugins` export and removed the direct package dependency.
- Removed unused UI components, exports, helpers, and a stale certification query.
- Removed the remaining mobile lint warning.
- Hardened hosted Supabase function execution grants so anonymous users cannot invoke SECURITY DEFINER functions.
- Removed unnecessary public object-listing access from the public post-images bucket.
- Pinned trigger-function search paths and removed their direct RPC execution grants.
- Reconciled all 23 missing hosted migration-history entries after comparing the hosted schema.
- Added the missing messaging Realtime publication and verified both tables are published.
- Eliminated all 55 RLS auth init-plan warnings and all 24 overlapping permissive-policy warnings.
- Restricted older implicit `PUBLIC` policies to signed-in users.
- Added encrypted large-session storage with automatic migration from the old SecureStore adapter.
- Added an isolated Supabase integration-test CI job and automatic safe admin Playwright execution.
- Migrated the Next 16 admin request gate from deprecated `middleware` to `proxy`.
- Corrected the Resend sender domain and Expo-visible Sentry DSN configuration.
- Fixed the OAuth signup-role finalizer's PostgreSQL reserved-name collision and
  added an employer social-signup regression test.

## Database release status

Migration history is reconciled. The OAuth role-finalizer fix is verified on the
local stack and remains pending deployment to the hosted project; the earlier
hardening migrations are already applied remotely.

## Prioritized TODO

### P0 — before release

- Run email registration, Google OAuth, and Apple OAuth end to end on physical iOS and Android devices using a release build. Verify account creation, deep-link return, session persistence, logout, and password reset.
- Verify the Resend domain is fully authenticated (SPF and DKIM) and send a real confirmation and password-reset email to at least two providers.
- Confirm the latest native auth/deep-link configuration is included in a new EAS build; an over-the-air update cannot add or change native URL-scheme configuration.
- Configure Apple in hosted Supabase Auth. It currently has no Apple client ID or signed secret and is disabled.
- Deploy `send-email` only after adding `RESEND_API_KEY`, `EMAIL_FROM`, and `SEND_EMAIL_SECRET`; the function is not currently deployed.

### P1 — security and reliability

- Enable leaked-password protection after upgrading the Supabase project to a plan that supports it. The current project returned a payment-required response for this setting.
- Ask Supabase Support to relocate the non-relocatable `pg_net` extension, or schedule a backed-up maintenance window to recreate it and all dependants. A normal `ALTER EXTENSION` is not supported by the installed extension.
- Add `EXPO_PUBLIC_SENTRY_DSN` to each EAS environment. Add private `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, and `SENTRY_PROJECT` values before enabling source-map/native-symbol uploads.

### P2 — maintainability and coverage

- Run the existing authenticated and destructive admin Playwright suites against a disposable staging project; they remain intentionally gated by credentials and mutation flags.
- Add mobile end-to-end tests for registration, OAuth deep links, role selection, job application, messaging, and push-notification navigation. These require an EAS/dev-client build and test identities.
- Replace remaining handwritten `any` query mappings with generated database types.
- Review RLS and indexes using representative production query plans after the policy cleanup.
- Upgrade to Expo SDK 57 in a dedicated native migration, rather than mixing it into a release patch.
- Review dependency updates in small batches with checks and device smoke tests.
- Run an accessibility pass covering screen-reader labels, focus order, dynamic type, contrast, reduced motion, keyboard navigation in admin, and Arabic RTL layouts.

## Notes on intentionally retained files

Static dead-code tooling reported Expo config files, dynamically loaded font packages, Sentry build tooling, and Supabase Edge Function entrypoints. These are discovered by build or deployment tooling and are not safe to delete as ordinary unused imports.
