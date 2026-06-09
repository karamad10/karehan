# Messaging — Design Spec

**Date:** 2026-06-09
**Status:** Approved (design); pending spec review → implementation plan
**Scope:** In-app 1:1 messaging between an employer and a job seeker, anchored to a job application.

## Goal

Close the communication gap in the recruitment loop. Today an employer can only
flip an application status pill (`under_review → shortlisted → hired`) and the
seeker passively sees it change. Messaging lets the two parties actually talk
("can you start Sunday?", "send a portfolio", "here's the interview link").

## Decisions (locked during brainstorming)

1. **Thread scope:** per **application**. A conversation *is* an application — no
   separate conversations table. Either party may message once the seeker has
   applied to that job.
2. **Message capabilities (v1):** plain **text + read state** only. No
   attachments (the CV is already shared via the application).
3. **UI surface:** anchored to the application — a shared conversation screen
   opened from the employer's applicant-detail screen and the seeker's
   application row. **No inbox tab in v1.** Unread surfaces through the existing
   notification bell + push.
4. **Data model:** single `messages` table keyed by `application_id`
   (Approach A). `conversations`/inbox can be added later without migrating data.

## Non-goals (v1)

Attachments, Messages inbox tab, typing indicators, edit/delete, presence/online
status, and proactive (no-application) employer→seeker outreach.

## Architecture

Reuses three existing conventions verbatim:
- **RLS gate** — the `applicant_access` pattern: participant = the application's
  `seeker_id`, or the application's `job.employer_id`.
- **Notifications + push** — `security definer` trigger inserts a `notifications`
  row; the existing `push_invoke` → `send-push` pipeline delivers it.
- **Realtime** — `supabase.channel(...).on("postgres_changes", { filter })` with
  React Query invalidation, as in `useNotifications`.

### 1. Database — `supabase/migrations/<timestamp>_messages.sql`

```sql
create table public.messages (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  sender_id      uuid not null references public.profiles(id),
  body           text not null check (char_length(btrim(body)) between 1 and 4000),
  read_at        timestamptz,
  created_at     timestamptz not null default now()
);
create index messages_application_created_idx on public.messages (application_id, created_at);
alter table public.messages enable row level security;
```

**Participant predicate** (used by the policies):
```sql
exists (
  select 1 from public.applications a
  left join public.jobs j on j.id = a.job_id
  where a.id = messages.application_id
    and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())
)
```

- **select:** participant predicate.
- **insert:** participant predicate **and** `sender_id = auth.uid()`.
- **update:** participant predicate **and** the caller is the *recipient*
  (`sender_id <> auth.uid()`); intended only to set `read_at`. (Body/sender are
  never updated by the app.)
- Add `public.messages` to the `supabase_realtime` publication.

### 2. Notifications + push — `supabase/migrations/<timestamp>_message_notify.sql`

```sql
-- on insert: resolve the recipient (the other participant) and notify them
create or replace function public.notify_message_received() ...
  -- sender is the seeker  -> recipient = job.employer_id
  -- sender is the employer -> recipient = application.seeker_id
  insert into public.notifications (user_id, type, title, body, data)
  values (recipient, 'message_received', '<sender name>',
          left(new.body, 140),
          jsonb_build_object('applicationId', new.application_id, 'jobId', <job id>));
```
- Mirrors `notify_application_received` / `notify_status_update`.
- Extend `packages/shared/.../notification-route.ts` so `message_received` routes
  to the conversation screen for the recipient's role.

### 3. Mobile — new module `apps/mobile/src/messaging/`

- **`useConversation(applicationId)`** — React Query fetch of messages ordered by
  `created_at`; `send(body)` (insert with `sender_id = uid`); `markIncomingRead()`
  (update `read_at = now()` where `sender_id <> uid and read_at is null`); a
  realtime subscription filtered by `application_id=eq.<id>` that invalidates the
  query. Marks incoming messages read on open.
- **`Conversation.tsx`** — chat UI: day-grouped bubble list (own messages emerald
  / incoming surface), sticky composer with send button, header showing the other
  party's name + job title. Message bodies render via `Text raw` (user content,
  never run through the translation table). RTL-aware via existing patterns.
- **Route screens** — `app/(employer)/conversation.tsx` and
  `app/(seeker)/conversation.tsx`, each declared `href: null` in its group
  `_layout` (like `c-about`), rendering `<Conversation applicationId={param} />`.

### 4. Entry points

- Employer `app/(employer)/applicant.tsx`: a **Message** button →
  `/(employer)/conversation?applicationId=<id>`.
- Seeker `app/(seeker)/applications.tsx`: a **Message** action per row →
  `/(seeker)/conversation?applicationId=<id>`.

### 5. Shared helpers (pure, unit-tested)

In `apps/mobile/src/messaging/` (or `packages/shared` if reused server-side):
- `recipientFor(senderId, { seekerId, employerId })`
- `unreadCount(messages, myId)`
- `groupByDay(messages)` / sort

## Data flow

1. Participant opens the conversation → `useConversation` loads messages, marks
   incoming unread→read, subscribes to realtime.
2. `send(body)` inserts a `messages` row (RLS checks participant + sender).
3. Realtime row event → both clients invalidate and re-render.
4. Insert trigger → `notifications` row for the recipient → push via existing
   pipeline → recipient's notification bell + push tap routes to the thread.

## Error handling

- Empty/whitespace-only body blocked client-side and by the DB `check`.
- Send failure: keep composer text, show inline error, allow retry (no optimistic
  delete of the typed message).
- Non-participant access is impossible by RLS (returns no rows / insert denied).
- If the application is deleted, messages cascade-delete.

## Testing

- **Jest (pure):** `recipientFor`, `unreadCount`, `groupByDay`.
- **pgTAP (`supabase/tests/`, following existing convention):** non-participant
  cannot select/insert; participant can; `read_at` update restricted to recipient;
  `notify_message_received` notifies the correct opposite party.
- All written test-first (red → green) per the repo's TDD practice.

## Rollout / ops notes

- New table is additive; no changes to existing tables.
- Realtime publication change + RLS apply on `db push` to hosted Supabase.
- Reuses the push pipeline, so message push depends on the same DB GUCs
  (`app.send_push_url` / `app.send_push_key`) already tracked in launch-readiness.
