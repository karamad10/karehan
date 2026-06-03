# Notifications — Design Spec

- **Project:** Karehan — dual-sided recruitment marketplace
- **Sub-project:** 5 — Notifications (in-app notification centre, preferences, triggers, device push)
- **Date:** 2026-06-03
- **Status:** Draft — awaiting user review
- **Builds on:** Foundation, Profiles, Jobs, Applications. Wires the existing `NotificationBell` (currently hardcoded `unread=0`, not tappable); fires on `applications` insert/update; first sub-project to add the serverless-glue layer (an Edge Function).

---

## 1. Scope

### In scope
- **`notifications` table** + in-app **notification centre** (bell → screen, read/unread, **realtime**) + **preferences** screen.
- **Triggers (DB):** `application_received` (employer, on apply) and `status_update` (seeker, on status change) — the deferred "notify on status change" lands here.
- **Device push (Expo):** token registration (`expo-notifications`) + a **`send-push` Edge Function** + a `notifications`-insert trigger that invokes it via pg_net. *In-app creation is fully testable now; real device delivery is verified on a dev build later (like OAuth / the CV viewer).*
- Wire the bell (real unread count + tappable, both role headers).

### Out of scope (deferred → TODO.md)
- **Job-match alerts** (fan-out by skill overlap), **48-hour expiry reminder** (scheduled job), **email channel**, **payment alerts** (Payments not built).

---

## 2. Data model (migration)

### `notifications`
`id uuid pk`, `user_id uuid → auth.users on delete cascade`, `type` enum **`notification_type`** (`application_received` | `status_update`), `title text`, `body text`, `data jsonb default '{}'` (routing payload, e.g. `{applicationId, jobId}`), `read boolean default false`, `created_at timestamptz`. Indexes: `(user_id, created_at desc)`, partial on `(user_id) where read = false`.
- **RLS:** owner `select` + `update` (to flip `read`) where `user_id = auth.uid()`; **no user insert** (the `security definer` triggers insert).

### `notification_preferences`
`user_id uuid pk → auth.users on delete cascade`, `push_enabled bool default true`, `app_status_updates bool default true`, `new_applicants bool default true`, `updated_at`. **RLS:** owner all. Created **lazily** (upsert-with-defaults on first read) — no signup-trigger change.

### `push_tokens`
`token text pk` (Expo token, globally unique per device), `user_id uuid → auth.users on delete cascade`, `platform text`, `created_at`. Index on `user_id`. **RLS:** owner `insert`/`select`/`delete` where `user_id = auth.uid()`.

---

## 3. Triggers (DB, `security definer`)

In-app notifications are **always created** (the centre shows everything); **preferences gate push only**.

- **`notify_application_received`** — `AFTER INSERT on applications`: looks up the job's `employer_id` + title and the seeker's `full_name`; inserts a `notifications` row for the **employer** ("New applicant — <name> applied to <job>", data `{applicationId, jobId}`).
- **`notify_status_update`** — `AFTER UPDATE on applications` when `status` changed: looks up the company name + job title; inserts a row for the **seeker** ("<company> moved you to <status> for <job>", data `{applicationId, jobId}`).

(These are AFTER-row triggers, independent of the existing `applications_guard_update`/`set_updated_at` BEFORE triggers.)

---

## 4. Device push (logic now, device-verified later)

- **Token registration:** on sign-in the app requests notification permission, gets the **Expo push token** (`expo-notifications`, needs the EAS `projectId`), and **upserts** it into `push_tokens` (by token). Removed on sign-out/delete.
- **`send-push` Edge Function** (Deno, `supabase/functions/send-push`): given a notification (the inserted row), loads the recipient's `push_tokens` + `notification_preferences`, checks `push_enabled` AND the per-type flag (`status_update`→`app_status_updates`, `application_received`→`new_applicants`), and POSTs to the **Expo Push API** (`https://exp.host/--/api/v2/push/send`) for each token.
- **Invocation:** a trigger on `notifications` `AFTER INSERT` calls the Edge Function via **pg_net** (`net.http_post`) with the new row + the function's auth header (Supabase Database-Webhook pattern). 
- **Verification:** the trigger/notification creation is integration-tested; the pg_net → Edge Function → Expo delivery path is verified on a **dev build** (documented, not auto-tested — Expo Go can't receive push).

---

## 5. In-app centre + bell

- **`useNotifications` hook:** the user's notifications via a Supabase **realtime** subscription (live on insert/update), `unreadCount`, `markRead(id)`, `markAllRead()`.
- **`NotificationBellButton`** wraps the existing presentational `NotificationBell` — reads `unreadCount`, and on press routes to the notification centre. Replace the hardcoded `headerRight` bell in both `(seeker)/_layout.tsx` and `(employer)/_layout.tsx`.
- **Notification centre** — a shared `NotificationCentre` component rendered by a hidden route in each group (`(seeker)/notifications.tsx`, `(employer)/notifications.tsx`). Lists notifications (unread = tinted + dot), **Mark all read**, and on tap **marks read + routes** via `data` (status_update → the job/applications; application_received → the applicant screen) using a pure `notificationRoute(n)` helper.
- **Notification settings** — a screen (hidden route per group) bound to `notification_preferences`: master push toggle + per-type toggles; deferred types greyed; email section greyed.

---

## 6. Components / reuse
- Shared code in `src/notifications/`: `useNotifications`, `usePushRegistration`, `useNotificationPreferences`, `NotificationCentre`, `NotificationBellButton`, `notificationRoute` (pure). Reuse `SectionCard`, `Text`, the type scale, theme. A simple `Switch`-style toggle (RN `Switch` or a small themed toggle) for preferences.

---

## 7. Non-functional / security
- **RLS:** notifications/preferences/push_tokens are strictly owner-only; cross-user reads impossible (integration-tested). Triggers are `security definer` (insert notifications for the counterpart user) with `search_path = public`.
- **Push privacy:** the Edge Function runs server-side with the service role; tokens never exposed to other users.
- **Realtime:** the notifications realtime channel is filtered to the user's own rows (RLS applies to realtime).
- **No over-notify:** one notification per event; status trigger fires only on actual change.

---

## 8. Testing
- **Unit (TDD):** `notificationRoute(notification)` (type+data → route path); preferences default shape.
- **Integration (live local Supabase):** applying to a job creates an `application_received` row for the employer with correct `data`; a status change creates a `status_update` row for the seeker; a user can read **only their own** notifications; `push_tokens`/`preferences` owner-only.
- **Edge Function / real push:** logic reviewed; delivery verified on a dev build (documented).

---

## 9. Dependencies & open items
1. **Branch base** — Foundation+Profiles+Jobs+Applications present (currently `feat-phase-number-2`; user manages git).
2. **`expo-notifications`** install + an EAS `projectId` in `app.json` (needed for the Expo push token; a dev build is required to actually receive push).
3. **Edge Function deploy** — `send-push` runs locally via `supabase functions serve`; deployed to the hosted project for production. The Expo Push API needs no key for basic sends.
4. **pg_net** — available in Supabase; the notifications-insert trigger uses it to call the function (local: ensure the function is served; verify end-to-end on a dev build).

---

## 10. Acceptance criteria
- Applying to a job creates an in-app notification for the employer; changing an application's status creates one for the seeker — both visible in the notification centre, newest first, marked unread.
- The bell shows the real unread count and opens the centre; tapping a notification marks it read and navigates to the related screen; "Mark all read" clears the count.
- Preferences persist (master + per-type) and gate **push** (not in-app creation); a user only ever sees their own notifications (RLS — integration-tested).
- Device push token is registered on sign-in and the `send-push` Edge Function + pg_net trigger are in place (live delivery verified on a dev build).
- Unit tests (`notificationRoute`) + RLS integration tests pass; `pnpm -r typecheck/lint/test` green; iOS bundle builds.
