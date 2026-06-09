# Messaging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Commits:** The repo owner runs with explicit commit control ("no commits/pushes" unless asked). Treat each `git commit` step as **"stage and pause for approval"** — or batch all commits at the end once approved. Do not push.

**Goal:** Add per-application 1:1 text messaging between an employer and a job seeker, with read state, realtime updates, and push notifications.

**Architecture:** A single `messages` table keyed by `application_id` (the conversation *is* the application). RLS reuses the existing `applicant_access` participant gate. A `security definer` insert trigger writes a `notifications` row for the recipient, which the existing `notifications_invoke_push` trigger turns into a push. The mobile client reads via React Query + a realtime `postgres_changes` subscription (same pattern as `useNotifications`). One shared `Conversation` component is reached from thin route screens in each role group; unread surfaces through the existing notification bell.

**Tech Stack:** Supabase (Postgres 17, RLS, pg_net, realtime), Expo + React Native, expo-router, @tanstack/react-query, TypeScript, Jest (mobile unit + supabase TS integration tests).

---

## Prerequisites — running the integration tests

DB/RLS/trigger tests are **TypeScript integration tests** under `supabase/tests/` (not pgTAP). To run them you need the local stack up with the new migrations applied:

```bash
# from repo root
pnpm dlx supabase start            # if not already running
pnpm dlx supabase db reset         # re-applies ALL migrations + seed (wipes local data)
export SUPABASE_URL=http://127.0.0.1:54321
export SUPABASE_ANON_KEY=$(pnpm dlx supabase status -o env | grep ANON_KEY | cut -d= -f2 | tr -d '"')
export SUPABASE_SERVICE_ROLE_KEY=$(pnpm dlx supabase status -o env | grep SERVICE_ROLE_KEY | cut -d= -f2 | tr -d '"')
cd supabase/tests && pnpm test:integration messages.integration
```

Mobile unit tests / typecheck / lint:
```bash
cd apps/mobile && npx jest && npx tsc --noEmit && npx expo lint app src
```
Shared unit tests:
```bash
cd packages/shared && pnpm test
```

---

## File Structure

**Create:**
- `supabase/migrations/<ts>_messages.sql` — `messages` table, indexes, RLS, realtime publication.
- `supabase/migrations/<ts>_message_notify.sql` — `message_received` enum value + insert trigger.
- `supabase/tests/messages.integration.test.ts` — RLS + trigger integration tests.
- `apps/mobile/src/messaging/messaging.ts` — pure helpers (`unreadCount`, `groupByDay`, `MessageRow`).
- `apps/mobile/src/messaging/__tests__/messaging.test.ts` — unit tests for the helpers.
- `apps/mobile/src/messaging/useConversation.ts` — React Query + realtime hook.
- `apps/mobile/src/messaging/Conversation.tsx` — chat UI (prop-driven, testable).
- `apps/mobile/src/messaging/__tests__/Conversation.test.tsx` — render/send test (mocks the hook).
- `apps/mobile/app/(employer)/conversation.tsx` — employer route screen.
- `apps/mobile/app/(seeker)/conversation.tsx` — seeker route screen.

**Modify:**
- `packages/shared/src/database.types.ts` — add `messages` table type + `message_received` enum value.
- `packages/shared/src/notification-route.ts` — route `message_received` to the conversation.
- `packages/shared/src/__tests__/notification-route.test.ts` — add `message_received` cases.
- `apps/mobile/app/(employer)/_layout.tsx` — register `conversation` as `href: null`.
- `apps/mobile/app/(seeker)/_layout.tsx` — register `conversation` as `href: null`.
- `apps/mobile/app/(employer)/applicant.tsx` — "Message applicant" button.
- `apps/mobile/app/(seeker)/applications.tsx` — "Message" action per row.

---

## Task 1: Database — `messages` table, RLS, realtime

**Files:**
- Create: `supabase/migrations/<ts>_messages.sql`
- Test: `supabase/tests/messages.integration.test.ts`

- [ ] **Step 1: Write the failing integration test**

Create `supabase/tests/messages.integration.test.ts`:

```typescript
import { makeUser, postJob } from "./helpers";

async function applyToJob(
  seeker: Awaited<ReturnType<typeof makeUser>>,
  jobId: string,
) {
  const { error } = await seeker.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: seeker.id });
  expect(error).toBeNull();
  const { data } = await seeker.client
    .from("applications")
    .select("id")
    .eq("job_id", jobId)
    .single();
  return data!.id as string;
}

it("participants can exchange messages; non-participants cannot read or send", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const outsider = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  const applicationId = await applyToJob(seeker, jobId);

  // seeker sends
  const { error: sendErr } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "Hello!" });
  expect(sendErr).toBeNull();

  // employer reads it and replies
  const { data: empView } = await emp.client
    .from("messages")
    .select("body, sender_id")
    .eq("application_id", applicationId);
  expect(empView!.some((m: any) => m.body === "Hello!")).toBe(true);

  const { error: replyErr } = await emp.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: emp.id, body: "Hi, thanks!" });
  expect(replyErr).toBeNull();

  // outsider cannot read
  const { data: leak } = await outsider.client
    .from("messages")
    .select("id")
    .eq("application_id", applicationId);
  expect(leak ?? []).toEqual([]);

  // outsider cannot send
  const { error: intrudeErr } = await outsider.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: outsider.id, body: "let me in" });
  expect(intrudeErr).not.toBeNull();

  // cannot forge sender_id
  const { error: forgeErr } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: emp.id, body: "spoofed" });
  expect(forgeErr).not.toBeNull();

  // empty body rejected
  const { error: emptyErr } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "   " });
  expect(emptyErr).not.toBeNull();
});

it("only the recipient can mark a message read", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  const applicationId = await applyToJob(seeker, jobId);

  const { data: inserted } = await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "read me" })
    .select("id")
    .single();
  const messageId = inserted!.id as string;

  // sender (seeker) cannot mark their own message read
  await seeker.client.from("messages").update({ read_at: new Date().toISOString() }).eq("id", messageId);
  const { data: stillUnread } = await emp.client.from("messages").select("read_at").eq("id", messageId).single();
  expect(stillUnread!.read_at).toBeNull();

  // recipient (employer) can
  await emp.client.from("messages").update({ read_at: new Date().toISOString() }).eq("id", messageId);
  const { data: nowRead } = await emp.client.from("messages").select("read_at").eq("id", messageId).single();
  expect(nowRead!.read_at).not.toBeNull();
});
```

- [ ] **Step 2: Run the test, verify it fails**

```bash
cd supabase/tests && pnpm test:integration messages.integration
```
Expected: FAIL — inserts error because relation `public.messages` does not exist.

- [ ] **Step 3: Create the migration**

```bash
cd supabase && pnpm dlx supabase migration new messages
```
Paste into the generated `supabase/migrations/<ts>_messages.sql`:

```sql
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_application_created_idx on public.messages (application_id, created_at);

alter table public.messages enable row level security;

create policy "participant reads messages" on public.messages
  for select to authenticated using (
    exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())));

create policy "participant sends messages" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())));

create policy "recipient marks read" on public.messages
  for update to authenticated using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())))
  with check (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())));

-- Enable realtime row events for the client subscription. Idempotent: ignores
-- "already a member" / "FOR ALL TABLES" publications.
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when others then null;
end $$;
```

- [ ] **Step 4: Apply migrations and run the test, verify it passes**

```bash
pnpm dlx supabase db reset
cd supabase/tests && pnpm test:integration messages.integration
```
Expected: PASS (both tests in this file).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests/messages.integration.test.ts
git commit -m "feat(messaging): messages table + RLS + realtime"
```

---

## Task 2: Database — `message_received` notification + push

**Files:**
- Create: `supabase/migrations/<ts>_message_notify.sql`
- Test: `supabase/tests/messages.integration.test.ts` (append a test)

- [ ] **Step 1: Append the failing trigger test**

Add to `supabase/tests/messages.integration.test.ts`:

```typescript
it("sending a message notifies the other participant with role + ids", async () => {
  const emp = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  const jobId = await postJob(emp);
  const applicationId = await applyToJob(seeker, jobId);

  // seeker -> employer
  await seeker.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: seeker.id, body: "Is this still open?" });

  const { data: empNotifs } = await emp.client
    .from("notifications")
    .select("type, data")
    .eq("user_id", emp.id);
  expect(
    empNotifs!.some(
      (n: any) =>
        n.type === "message_received" &&
        n.data.applicationId === applicationId &&
        n.data.jobId === jobId &&
        n.data.recipientRole === "employer",
    ),
  ).toBe(true);

  // employer -> seeker
  await emp.client
    .from("messages")
    .insert({ application_id: applicationId, sender_id: emp.id, body: "Yes it is!" });

  const { data: seekerNotifs } = await seeker.client
    .from("notifications")
    .select("type, data")
    .eq("user_id", seeker.id);
  expect(
    seekerNotifs!.some(
      (n: any) => n.type === "message_received" && n.data.recipientRole === "job_seeker",
    ),
  ).toBe(true);
});
```

- [ ] **Step 2: Run it, verify it fails**

```bash
cd supabase/tests && pnpm test:integration messages.integration
```
Expected: FAIL — no `message_received` notifications produced (and the enum value doesn't exist yet).

- [ ] **Step 3: Create the migration**

```bash
cd supabase && pnpm dlx supabase migration new message_notify
```
Paste into `supabase/migrations/<ts>_message_notify.sql`:

```sql
-- Idempotent enum extension. (Adding the value and only USING it at runtime in
-- later transactions is safe; the function body below is stored text, not
-- evaluated at migration time.)
alter type public.notification_type add value if not exists 'message_received';

create or replace function public.notify_message_received()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_seeker uuid; v_employer uuid; v_job uuid;
  v_recipient uuid; v_recipient_role text; v_sender_name text;
begin
  select a.seeker_id, j.employer_id, j.id
    into v_seeker, v_employer, v_job
    from public.applications a join public.jobs j on j.id = a.job_id
    where a.id = new.application_id;

  if new.sender_id = v_seeker then
    v_recipient := v_employer; v_recipient_role := 'employer';
  else
    v_recipient := v_seeker; v_recipient_role := 'job_seeker';
  end if;

  select full_name into v_sender_name from public.profiles where id = new.sender_id;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_recipient, 'message_received',
    coalesce(v_sender_name, 'New message'),
    left(new.body, 140),
    jsonb_build_object('applicationId', new.application_id, 'jobId', v_job, 'recipientRole', v_recipient_role)
  );
  return new;
end; $$;

create trigger messages_notify_received
  after insert on public.messages for each row execute function public.notify_message_received();
```

- [ ] **Step 4: Apply and run, verify it passes**

```bash
pnpm dlx supabase db reset
cd supabase/tests && pnpm test:integration messages.integration
```
Expected: PASS (all three tests). The existing `notifications_invoke_push` trigger now also fires for these rows — no extra push wiring needed.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests/messages.integration.test.ts
git commit -m "feat(messaging): notify recipient on new message"
```

---

## Task 3: Shared — types + notification route

**Files:**
- Modify: `packages/shared/src/database.types.ts`
- Modify: `packages/shared/src/notification-route.ts`
- Test: `packages/shared/src/__tests__/notification-route.test.ts`

- [ ] **Step 1: Add the failing route test**

Append to `packages/shared/src/__tests__/notification-route.test.ts`:

```typescript
import { notificationRoute } from "../notification-route";

it("routes message_received to the recipient's conversation screen", () => {
  expect(
    notificationRoute({ type: "message_received", data: { applicationId: "app-1", recipientRole: "employer" } }),
  ).toBe("/(employer)/conversation?applicationId=app-1");

  expect(
    notificationRoute({ type: "message_received", data: { applicationId: "app-1", recipientRole: "job_seeker" } }),
  ).toBe("/(seeker)/conversation?applicationId=app-1");

  expect(notificationRoute({ type: "message_received", data: {} })).toBeNull();
});
```

> If the file already imports `notificationRoute`, omit the duplicate import line — keep only the `it(...)` block.

- [ ] **Step 2: Run it, verify it fails**

```bash
cd packages/shared && pnpm test notification-route
```
Expected: FAIL — `message_received` returns `null` (falls through), so the first assertion fails.

- [ ] **Step 3: Add the route**

In `packages/shared/src/notification-route.ts`, add this branch before the final `return null;`:

```typescript
  if (n.type === "message_received") {
    if (!d.applicationId) return null;
    const group = d.recipientRole === "employer" ? "(employer)" : "(seeker)";
    return `/${group}/conversation?applicationId=${d.applicationId}`;
  }
```

- [ ] **Step 4: Run it, verify it passes**

```bash
cd packages/shared && pnpm test notification-route
```
Expected: PASS.

- [ ] **Step 5: Add the `messages` table type + enum value to `database.types.ts`**

In `packages/shared/src/database.types.ts`, inside `public.Tables`, add this block immediately **before** the `notifications: {` entry (≈ line 471):

```typescript
      messages: {
        Row: {
          application_id: string
          body: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        Insert: {
          application_id: string
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
        }
        Update: {
          application_id?: string
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
```

Then extend the `notification_type` enum **union** (≈ line 707) by adding a line after `        | "broadcast"`:

```typescript
        | "message_received"
```

And add `"message_received",` to the `notification_type` array inside the `Constants` block near the end of the file (the array that lists `"application_received", "status_update", ... "broadcast"`).

- [ ] **Step 6: Typecheck shared, verify clean**

```bash
cd packages/shared && npx tsc --noEmit
```
Expected: no output (clean).

- [ ] **Step 7: Commit**

```bash
git add packages/shared
git commit -m "feat(messaging): shared message types + notification route"
```

---

## Task 4: Mobile — pure helpers + conversation hook

**Files:**
- Create: `apps/mobile/src/messaging/messaging.ts`
- Test: `apps/mobile/src/messaging/__tests__/messaging.test.ts`
- Create: `apps/mobile/src/messaging/useConversation.ts`

- [ ] **Step 1: Write the failing helper test**

Create `apps/mobile/src/messaging/__tests__/messaging.test.ts`:

```typescript
import { unreadCount, groupByDay, type MessageRow } from "../messaging";

const msg = (over: Partial<MessageRow>): MessageRow => ({
  id: Math.random().toString(36).slice(2),
  application_id: "app-1",
  sender_id: "other",
  body: "hi",
  read_at: null,
  created_at: "2026-06-09T10:00:00.000Z",
  ...over,
});

it("counts only incoming, unread messages", () => {
  const rows = [
    msg({ sender_id: "other", read_at: null }),   // unread incoming
    msg({ sender_id: "other", read_at: "2026-06-09T11:00:00Z" }), // read incoming
    msg({ sender_id: "me", read_at: null }),       // my own
  ];
  expect(unreadCount(rows, "me")).toBe(1);
});

it("groups messages by calendar day in order", () => {
  const rows = [
    msg({ created_at: "2026-06-08T22:00:00.000Z" }),
    msg({ created_at: "2026-06-09T08:00:00.000Z" }),
    msg({ created_at: "2026-06-09T09:00:00.000Z" }),
  ];
  const groups = groupByDay(rows);
  expect(groups.map((g) => g.day)).toEqual(["2026-06-08", "2026-06-09"]);
  expect(groups[1].messages).toHaveLength(2);
});
```

- [ ] **Step 2: Run it, verify it fails**

```bash
cd apps/mobile && npx jest messaging.test
```
Expected: FAIL — cannot resolve `../messaging`.

- [ ] **Step 3: Implement the helpers**

Create `apps/mobile/src/messaging/messaging.ts`:

```typescript
export type MessageRow = {
  id: string;
  application_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export function unreadCount(messages: MessageRow[], myId: string): number {
  return messages.filter((m) => m.sender_id !== myId && !m.read_at).length;
}

export type DayGroup = { day: string; messages: MessageRow[] };

export function groupByDay(messages: MessageRow[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const m of messages) {
    const day = m.created_at.slice(0, 10); // YYYY-MM-DD
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.messages.push(m);
    else groups.push({ day, messages: [m] });
  }
  return groups;
}
```

- [ ] **Step 4: Run it, verify it passes**

```bash
cd apps/mobile && npx jest messaging.test
```
Expected: PASS.

- [ ] **Step 5: Create the conversation hook**

Create `apps/mobile/src/messaging/useConversation.ts`:

```typescript
import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import type { MessageRow } from "./messaging";

let nextMessagesChannelId = 0;

export function useConversation(applicationId?: string) {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();
  const key = useMemo(() => ["messages", applicationId] as const, [applicationId]);

  const query = useQuery({
    queryKey: key,
    enabled: !!applicationId,
    queryFn: async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("application_id", applicationId!)
        .order("created_at", { ascending: true });
      return (data ?? []) as MessageRow[];
    },
  });

  // Realtime: re-fetch when any message for this application changes.
  useEffect(() => {
    if (!applicationId) return;
    const channelId = ++nextMessagesChannelId;
    const channel = supabase
      .channel(`messages:${applicationId}:${channelId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `application_id=eq.${applicationId}` },
        () => qc.invalidateQueries({ queryKey: key }),
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [applicationId, key, qc]);

  // Mark incoming unread messages as read once they're loaded.
  useEffect(() => {
    if (!applicationId || !uid || !query.data) return;
    const hasUnread = query.data.some((m) => m.sender_id !== uid && !m.read_at);
    if (!hasUnread) return;
    void supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("application_id", applicationId)
      .neq("sender_id", uid)
      .is("read_at", null)
      .then(() => qc.invalidateQueries({ queryKey: key }));
  }, [applicationId, uid, query.data, key, qc]);

  async function send(body: string): Promise<{ error?: string }> {
    const text = body.trim();
    if (!text || !applicationId || !uid) return { error: "Cannot send" };
    const { error } = await supabase
      .from("messages")
      .insert({ application_id: applicationId, sender_id: uid, body: text });
    if (!error) qc.invalidateQueries({ queryKey: key });
    return { error: error?.message };
  }

  return { ...query, messages: query.data ?? [], send, uid };
}
```

- [ ] **Step 6: Typecheck, verify clean**

```bash
cd apps/mobile && npx tsc --noEmit
```
Expected: no output. (`.from("messages")` resolves because Task 3 added the type.)

- [ ] **Step 7: Commit**

```bash
git add apps/mobile/src/messaging
git commit -m "feat(messaging): conversation hook + helpers"
```

---

## Task 5: Mobile — Conversation UI + route screens

**Files:**
- Create: `apps/mobile/src/messaging/Conversation.tsx`
- Test: `apps/mobile/src/messaging/__tests__/Conversation.test.tsx`
- Create: `apps/mobile/app/(employer)/conversation.tsx`
- Create: `apps/mobile/app/(seeker)/conversation.tsx`
- Modify: `apps/mobile/app/(employer)/_layout.tsx`
- Modify: `apps/mobile/app/(seeker)/_layout.tsx`

- [ ] **Step 1: Write the failing component test**

Create `apps/mobile/src/messaging/__tests__/Conversation.test.tsx`:

```tsx
import { render, screen, fireEvent } from "@testing-library/react-native";
import { Conversation } from "../Conversation";

const send = jest.fn().mockResolvedValue({});
jest.mock("../useConversation", () => ({
  useConversation: () => ({
    messages: [
      { id: "1", application_id: "a", sender_id: "peer", body: "Hello there", read_at: null, created_at: "2026-06-09T10:00:00Z" },
    ],
    isLoading: false,
    uid: "me",
    send,
  }),
}));

it("renders messages and sends a draft", () => {
  render(<Conversation applicationId="a" peerName="Acme Corp" />);
  expect(screen.getByText("Hello there")).toBeTruthy();
  expect(screen.getByText("Acme Corp")).toBeTruthy();

  fireEvent.changeText(screen.getByPlaceholderText("Message…"), "Hi back");
  fireEvent.press(screen.getByLabelText("Send"));
  expect(send).toHaveBeenCalledWith("Hi back");
});
```

- [ ] **Step 2: Run it, verify it fails**

```bash
cd apps/mobile && npx jest Conversation.test
```
Expected: FAIL — cannot resolve `../Conversation`.

- [ ] **Step 3: Implement the component**

Create `apps/mobile/src/messaging/Conversation.tsx`:

```tsx
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Display, Text } from "../ui";
import { useConversation } from "./useConversation";

export function Conversation({
  applicationId,
  peerName,
  subtitle,
}: {
  applicationId: string;
  peerName?: string;
  subtitle?: string;
}) {
  const t = useTheme();
  const { messages, isLoading, send, uid } = useConversation(applicationId);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const onSend = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    const { error } = await send(draft);
    setSending(false);
    if (!error) setDraft("");
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.color.paper }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ padding: t.spacing.md, borderBottomWidth: 1, borderBottomColor: t.color.line }}>
        <Display style={{ fontSize: 20 }}>{peerName ?? "Conversation"}</Display>
        {subtitle ? <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{subtitle}</Text> : null}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: t.spacing.md, gap: 8 }}>
        {isLoading ? <Text style={{ color: t.color.muted }}>Loading…</Text> : null}
        {!isLoading && messages.length === 0 ? (
          <Text style={{ color: t.color.muted, textAlign: "center", marginTop: 24 }}>No messages yet. Say hello 👋</Text>
        ) : null}
        {messages.map((m) => {
          const mine = m.sender_id === uid;
          return (
            <View
              key={m.id}
              style={{
                alignSelf: mine ? "flex-end" : "flex-start",
                maxWidth: "82%",
                backgroundColor: mine ? t.color.emerald : t.color.surface,
                borderColor: t.color.line,
                borderWidth: mine ? 0 : 1,
                borderRadius: 16,
                paddingVertical: 9,
                paddingHorizontal: 13,
              }}
            >
              <Text style={{ color: mine ? "#fff" : t.color.ink }}>{m.body}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 8,
          padding: t.spacing.sm,
          borderTopWidth: 1,
          borderTopColor: t.color.line,
        }}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Message…"
          placeholderTextColor={t.color.muted}
          multiline
          style={{
            flex: 1,
            maxHeight: 120,
            borderWidth: 1,
            borderColor: t.color.border,
            borderRadius: t.radius.md,
            paddingHorizontal: 12,
            paddingVertical: 8,
            backgroundColor: t.color.surface,
            color: t.color.ink,
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          onPress={onSend}
          disabled={!draft.trim() || sending}
          style={{
            backgroundColor: draft.trim() ? t.color.emerald : t.color.border,
            borderRadius: t.radius.md,
            paddingVertical: 10,
            paddingHorizontal: 16,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
```

> Note: message bodies render through `<Text>` directly. If i18n auto-translation is later (re)introduced on the `Text` component, add a `raw` prop here so user content is never run through the translation table.

- [ ] **Step 4: Run the component test, verify it passes**

```bash
cd apps/mobile && npx jest Conversation.test
```
Expected: PASS.

- [ ] **Step 5: Create the route screens**

Create `apps/mobile/app/(employer)/conversation.tsx`:

```tsx
import { useLocalSearchParams } from "expo-router";
import { Conversation } from "../../src/messaging/Conversation";

export default function EmployerConversation() {
  const { applicationId, peerName } = useLocalSearchParams<{ applicationId: string; peerName?: string }>();
  return <Conversation applicationId={applicationId} peerName={peerName} />;
}
```

Create `apps/mobile/app/(seeker)/conversation.tsx`:

```tsx
import { useLocalSearchParams } from "expo-router";
import { Conversation } from "../../src/messaging/Conversation";

export default function SeekerConversation() {
  const { applicationId, peerName } = useLocalSearchParams<{ applicationId: string; peerName?: string }>();
  return <Conversation applicationId={applicationId} peerName={peerName} />;
}
```

- [ ] **Step 6: Register the screens as `href: null`**

In `apps/mobile/app/(employer)/_layout.tsx`, add this line after the `applicant` screen (line 16):

```tsx
      <Tabs.Screen name="conversation" options={{ href: null }} />
```

In `apps/mobile/app/(seeker)/_layout.tsx`, add the same line alongside the other `href: null` screens (e.g. after the `job-detail`/`p-*` entries):

```tsx
      <Tabs.Screen name="conversation" options={{ href: null }} />
```

- [ ] **Step 7: Typecheck + lint, verify clean**

```bash
cd apps/mobile && npx tsc --noEmit && npx expo lint app src
```
Expected: clean.

- [ ] **Step 8: Commit**

```bash
git add apps/mobile/src/messaging apps/mobile/app
git commit -m "feat(messaging): conversation screen + routes"
```

---

## Task 6: Mobile — entry points

**Files:**
- Modify: `apps/mobile/app/(employer)/applicant.tsx`
- Modify: `apps/mobile/app/(seeker)/applications.tsx`

- [ ] **Step 1: Employer — add a "Message applicant" button**

In `apps/mobile/app/(employer)/applicant.tsx`:

Change the import on line 2 to add `useRouter`:
```tsx
import { useLocalSearchParams, useRouter } from "expo-router";
```

Add the router after line 10 (`const t = useTheme();`):
```tsx
  const router = useRouter();
```

Add the button immediately after the header `</View>` (the block ending line 27, before the `Set status` SectionCard):
```tsx
      <Button
        label="Message applicant"
        accent="employer"
        onPress={() => router.push({ pathname: "/(employer)/conversation", params: { applicationId, peerName: name } })}
      />
```

- [ ] **Step 2: Seeker — add a "Message" action per application row**

In `apps/mobile/app/(seeker)/applications.tsx`, replace the row's bottom `View` (lines 17-20) with one that adds a Message action:

```tsx
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <StatusPill status={a.status} />
            <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
              <Text
                onPress={() => router.push({ pathname: "/(seeker)/conversation", params: { applicationId: a.id, peerName: a.company ?? "Employer" } })}
                style={{ color: t.color.emerald, fontSize: t.font.size.micro }}
              >
                Message
              </Text>
              {a.status === "submitted" ? (
                <Text onPress={() => withdraw(a.id)} style={{ color: t.color.danger, fontSize: t.font.size.micro }}>Withdraw</Text>
              ) : (
                <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{new Date(a.created_at).toLocaleDateString()}</Text>
              )}
            </View>
          </View>
```

- [ ] **Step 3: Typecheck + lint, verify clean**

```bash
cd apps/mobile && npx tsc --noEmit && npx expo lint app src
```
Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/app
git commit -m "feat(messaging): entry points from applicant + applications"
```

---

## Task 7: Full verification

- [ ] **Step 1: Mobile suite**

```bash
cd apps/mobile && npx jest && npx tsc --noEmit && npx expo lint app src
```
Expected: all tests pass, typecheck clean, lint clean.

- [ ] **Step 2: Shared suite**

```bash
cd packages/shared && pnpm test && npx tsc --noEmit
```
Expected: pass + clean.

- [ ] **Step 3: DB integration**

```bash
pnpm dlx supabase db reset
cd supabase/tests && pnpm test:integration messages.integration
```
Expected: all messaging tests pass.

- [ ] **Step 4: Manual smoke (dev build, two accounts)**

As an employer, open an applicant → **Message applicant** → send. As that seeker (second device/account), open Applications → **Message** → confirm the message arrived in realtime, a push/notification fired, and tapping the notification opens the conversation.

---

## Self-review notes (already reconciled)

- **Spec coverage:** messages table + RLS (Task 1), notify+push reuse (Task 2), shared types + route (Task 3), hook + helpers (Task 4), Conversation + routes (Task 5), entry points (Task 6), tests throughout. Out-of-scope items (attachments, inbox tab, typing, edit/delete) intentionally excluded.
- **Enum safety:** `message_received` is added with `add value if not exists` in a migration separate from the table; only used at runtime by the trigger.
- **Type consistency:** `MessageRow` shape matches the SQL columns and the `database.types.ts` `messages.Row`; `recipientRole` values (`"employer"` / `"job_seeker"`) match between the SQL trigger and `notification-route.ts`.
- **Realtime:** publication add is idempotent (guarded `do $$ … exception when others then null`).
