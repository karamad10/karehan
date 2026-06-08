# Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **⚠️ GIT RULE (project standing rule):** Do **NOT** run `git add` / `git commit` / `git push`. The user handles all git. End each task by leaving changes in the working tree and reporting. Wherever a step would commit, just verify and stop.

> **⚠️ BRANCH PREREQUISITE:** Builds on Foundation + Profiles + Jobs + Applications (currently `feat-phase-number-2`). Needs `applications`, `jobs`, `employer_profiles`, `profiles`, the warm-editorial theme + type scale, `useAuth().userId`, and the existing presentational `NotificationBell`. If absent, STOP.

**Goal:** In-app notifications (centre + realtime + read/unread) with preferences, fired by DB triggers on application insert / status change, plus the device-push delivery layer (Expo token registration + a send Edge Function).

**Architecture:** A `notifications` table written by `security definer` triggers on `applications`; in-app always created, preferences gate push only. A `useNotifications` realtime hook drives the centre + the wired bell. Device push = `push_tokens` + an `expo-notifications` registration hook + a Deno `send-push` Edge Function invoked by a config-gated pg_net trigger (in-app testable now; real delivery verified on a dev build).

**Tech Stack:** Expo SDK 56, Expo Router, Supabase (+ pg_net, Edge Functions/Deno), TanStack Query + realtime, expo-notifications, Jest + RNTL.

## Spec reference
Implements `docs/superpowers/specs/2026-06-03-notifications-design.md`. Read it first.

## Conventions
- Repo root: `/Users/karam.salloum@new10.com/Library/CloudStorage/OneDrive-New10/Desktop/RepoK/karehan`. Local Supabase running for DB tasks.
- Migrations: `pnpm dlx supabase migration new <name>` → SQL → `pnpm dlx supabase migration up`. Types: `pnpm dlx supabase gen types typescript --local > packages/shared/src/database.types.ts` (starts with `export type Json =`).
- Integration env: `SUPABASE_URL=http://127.0.0.1:54321`, `SUPABASE_ANON_KEY=<publishable from \`pnpm dlx supabase status\`>`.

## File structure
```
packages/shared/src/
  notification-route.ts   # notificationRoute (pure, TDD)
  push-policy.ts          # shouldSendPush (pure, TDD)
  database.types.ts       # regenerated
apps/mobile/src/notifications/
  useNotifications.ts | useNotificationPreferences.ts | usePushRegistration.ts
  NotificationCentre.tsx | NotificationBellButton.tsx
apps/mobile/app/(seeker)/  notifications.tsx | notification-settings.tsx
apps/mobile/app/(employer)/ notifications.tsx | notification-settings.tsx
supabase/functions/send-push/index.ts   # Deno Edge Function
supabase/migrations/        # 3 migrations
supabase/tests/notifications.integration.test.ts
```

---

# Phase A — Data + triggers

### Task 1: notifications + preferences + push_tokens + RLS

**Files:** `migration new notifications`

- [ ] **Step 1: write**
```sql
create type public.notification_type as enum ('application_received','status_update');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);
create index notifications_unread_idx on public.notifications(user_id) where read = false;
alter table public.notifications enable row level security;
create policy "own notifications read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "own notifications update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  push_enabled boolean not null default true,
  app_status_updates boolean not null default true,
  new_applicants boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
create policy "own prefs" on public.notification_preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text,
  created_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens(user_id);
alter table public.push_tokens enable row level security;
create policy "own push tokens" on public.push_tokens for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
```
- [ ] **Step 2: apply + verify** — `migration up`; confirm 3 tables, enum, indexes, policies. Do NOT commit.

---

### Task 2: notify triggers (application_received + status_update)

**Files:** `migration new notify_triggers`

- [ ] **Step 1: write**
```sql
create or replace function public.notify_application_received()
returns trigger language plpgsql security definer set search_path = public as $$
declare emp uuid; jt text; nm text;
begin
  select j.employer_id, j.title into emp, jt from public.jobs j where j.id = new.job_id;
  select full_name into nm from public.profiles where id = new.seeker_id;
  insert into public.notifications (user_id, type, title, body, data)
  values (emp, 'application_received', 'New applicant',
          coalesce(nm,'Someone') || ' applied to ' || coalesce(jt,'your job') || '.',
          jsonb_build_object('applicationId', new.id, 'jobId', new.job_id));
  return new;
end; $$;
create trigger applications_notify_received
  after insert on public.applications for each row execute function public.notify_application_received();

create or replace function public.notify_status_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare cn text; jt text;
begin
  if new.status is distinct from old.status then
    select ep.company_name, j.title into cn, jt
      from public.jobs j join public.employer_profiles ep on ep.profile_id = j.employer_id
      where j.id = new.job_id;
    insert into public.notifications (user_id, type, title, body, data)
    values (new.seeker_id, 'status_update', 'Application update',
            coalesce(cn,'An employer') || ' moved you to ' || replace(new.status::text,'_',' ') || ' for ' || coalesce(jt,'a role') || '.',
            jsonb_build_object('applicationId', new.id, 'jobId', new.job_id));
  end if;
  return new;
end; $$;
create trigger applications_notify_status
  after update on public.applications for each row execute function public.notify_status_update();
```
- [ ] **Step 2: apply + verify** — `migration up`; the two AFTER triggers exist on `applications`. Do NOT commit.

---

### Task 3: config-gated pg_net push-invoke trigger

**Files:** `migration new push_invoke`

- [ ] **Step 1: write** (no-ops unless the URL setting is configured → push is opt-in per environment; in-app notifications work regardless)
```sql
create extension if not exists pg_net;

create or replace function public.invoke_send_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare fn_url text := current_setting('app.send_push_url', true);
begin
  if fn_url is not null and fn_url <> '' then
    perform net.http_post(
      url := fn_url,
      headers := jsonb_build_object('Content-Type','application/json',
                 'Authorization','Bearer ' || coalesce(current_setting('app.send_push_key', true), '')),
      body := jsonb_build_object('notification', to_jsonb(new))
    );
  end if;
  return new;
end; $$;
create trigger notifications_invoke_push
  after insert on public.notifications for each row execute function public.invoke_send_push();
```
- [ ] **Step 2: apply + verify** — `migration up`; pg_net enabled; trigger present. (To actually deliver locally you'd `alter database postgres set app.send_push_url = 'http://host.docker.internal:54321/functions/v1/send-push'` and `app.send_push_key`, plus `supabase functions serve send-push` — that's the dev-build verification step, not required for the in-app tests.) Do NOT commit.

---

### Task 4: regenerate types

- [ ] **Step 1:** `pnpm dlx supabase gen types typescript --local > packages/shared/src/database.types.ts` (starts with `export type Json =`).
- [ ] **Step 2:** confirm `notifications`, `notification_preferences`, `push_tokens`, `notification_type`; `pnpm --filter @karehan/shared typecheck` clean. Do NOT commit.

---

# Phase B — Push Edge Function

### Task 5: `send-push` Edge Function (Deno)

**Files:** Create `supabase/functions/send-push/index.ts`

- [ ] **Step 1: implement** — receives `{ notification }`, loads the recipient's prefs + tokens with the service role, gates on prefs, POSTs to Expo Push.
```ts
// supabase/functions/send-push/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PREF_FLAG: Record<string, "app_status_updates" | "new_applicants"> = {
  status_update: "app_status_updates",
  application_received: "new_applicants",
};

Deno.serve(async (req) => {
  try {
    const { notification } = await req.json();
    if (!notification?.user_id) return new Response("no notification", { status: 400 });
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: prefs } = await supabase.from("notification_preferences").select("*").eq("user_id", notification.user_id).maybeSingle();
    const push = prefs?.push_enabled ?? true;
    const flag = PREF_FLAG[notification.type];
    const typeOn = flag ? (prefs?.[flag] ?? true) : true;
    if (!push || !typeOn) return new Response("muted", { status: 200 });

    const { data: tokens } = await supabase.from("push_tokens").select("token").eq("user_id", notification.user_id);
    const messages = (tokens ?? []).map((t: { token: string }) => ({
      to: t.token, sound: "default", title: notification.title, body: notification.body, data: notification.data ?? {},
    }));
    if (messages.length) {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(messages),
      });
    }
    return new Response(JSON.stringify({ sent: messages.length }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
```
- [ ] **Step 2: verify it loads** — `pnpm dlx supabase functions serve send-push --no-verify-jwt` boots without error (Ctrl-C to stop). (End-to-end delivery is a dev-build step.) Do NOT commit.

> The pref-gating logic here mirrors the pure `shouldSendPush` from Task 6 (Deno can't import the node shared package; keep the two in sync — both are tiny).

---

# Phase C — Shared logic + hooks

### Task 6: `notificationRoute` + `shouldSendPush` (TDD)

**Files:** Create `packages/shared/src/notification-route.ts`, `push-policy.ts` (+ index), tests.

- [ ] **Step 1: failing tests**
```ts
// packages/shared/src/__tests__/notification-route.test.ts
import { notificationRoute } from "../notification-route";
it("routes status_update to the seeker job detail", () => {
  expect(notificationRoute({ type: "status_update", data: { jobId: "j1" } })).toBe("/(seeker)/job-detail?id=j1");
});
it("routes application_received to the applicant screen", () => {
  expect(notificationRoute({ type: "application_received", data: { applicationId: "a1" } })).toBe("/(employer)/applicant?applicationId=a1");
});
it("falls back to the centre when data is missing", () => {
  expect(notificationRoute({ type: "status_update", data: {} })).toBeNull();
});
```
```ts
// packages/shared/src/__tests__/push-policy.test.ts
import { shouldSendPush } from "../push-policy";
it("respects the master switch", () => {
  expect(shouldSendPush({ push_enabled: false, app_status_updates: true, new_applicants: true }, "status_update")).toBe(false);
});
it("respects the per-type flag", () => {
  expect(shouldSendPush({ push_enabled: true, app_status_updates: false, new_applicants: true }, "status_update")).toBe(false);
  expect(shouldSendPush({ push_enabled: true, app_status_updates: true, new_applicants: true }, "status_update")).toBe(true);
});
it("defaults to true when prefs are absent", () => {
  expect(shouldSendPush(null, "application_received")).toBe(true);
});
```
- [ ] **Step 2: run → fail.**
- [ ] **Step 3: implement**
```ts
// packages/shared/src/notification-route.ts
export function notificationRoute(n: { type: string; data: Record<string, any> | null }): string | null {
  const d = n.data ?? {};
  if (n.type === "status_update") return d.jobId ? `/(seeker)/job-detail?id=${d.jobId}` : null;
  if (n.type === "application_received") return d.applicationId ? `/(employer)/applicant?applicationId=${d.applicationId}` : null;
  return null;
}
```
```ts
// packages/shared/src/push-policy.ts
type Prefs = { push_enabled: boolean; app_status_updates: boolean; new_applicants: boolean } | null | undefined;
export function shouldSendPush(prefs: Prefs, type: "status_update" | "application_received"): boolean {
  const push = prefs?.push_enabled ?? true;
  if (!push) return false;
  if (type === "status_update") return prefs?.app_status_updates ?? true;
  if (type === "application_received") return prefs?.new_applicants ?? true;
  return true;
}
```
- [ ] **Step 4:** add both to `packages/shared/src/index.ts`; run → pass. Do NOT commit.

---

### Task 7: `useNotifications` (realtime)

**Files:** Create `apps/mobile/src/notifications/useNotifications.ts`

- [ ] **Step 1: implement**
```tsx
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

export function useNotifications() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  const key = ["notifications", uid];

  const query = useQuery({
    queryKey: key, enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("notifications").select("*").eq("user_id", uid!).order("created_at", { ascending: false }).limit(100);
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!uid) return;
    const channel = supabase.channel(`notifications:${uid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
        () => qc.invalidateQueries({ queryKey: key }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [uid]);

  const unreadCount = (query.data ?? []).filter((n: any) => !n.read).length;
  async function markRead(id: string) { await supabase.from("notifications").update({ read: true }).eq("id", id); qc.invalidateQueries({ queryKey: key }); }
  async function markAllRead() { if (!uid) return; await supabase.from("notifications").update({ read: true }).eq("user_id", uid).eq("read", false); qc.invalidateQueries({ queryKey: key }); }
  return { uid, ...query, unreadCount, markRead, markAllRead };
}
```
- [ ] **Step 2:** typecheck. Do NOT commit.

---

### Task 8: preferences hook + push registration hook

**Files:** add dep; Create `apps/mobile/src/notifications/useNotificationPreferences.ts`, `usePushRegistration.ts`

- [ ] **Step 1: install** `pnpm --filter @karehan/mobile exec expo install expo-notifications expo-device`
- [ ] **Step 2: `useNotificationPreferences.ts`** (lazy upsert defaults)
```tsx
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

const DEFAULTS = { push_enabled: true, app_status_updates: true, new_applicants: true };
export function useNotificationPreferences() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient(); const key = ["notification-prefs", uid];
  const query = useQuery({
    queryKey: key, enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("notification_preferences").select("*").eq("user_id", uid!).maybeSingle();
      if (data) return data;
      const { data: created } = await supabase.from("notification_preferences").upsert({ user_id: uid!, ...DEFAULTS }).select("*").single();
      return created;
    },
  });
  async function set(patch: Partial<typeof DEFAULTS>) {
    if (!uid) return;
    await supabase.from("notification_preferences").upsert({ user_id: uid, ...(query.data ?? DEFAULTS), ...patch, updated_at: new Date().toISOString() });
    qc.invalidateQueries({ queryKey: key });
  }
  return { ...query, set };
}
```
- [ ] **Step 3: `usePushRegistration.ts`** (best-effort; safe in Expo Go / simulator)
```tsx
import { useEffect } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { supabase } from "../lib/supabase";

export function usePushRegistration(userId?: string | null) {
  useEffect(() => {
    if (!userId || !Device.isDevice) return;
    (async () => {
      try {
        const { status: existing } = await Notifications.getPermissionsAsync();
        let status = existing;
        if (existing !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
        if (status !== "granted") return;
        const projectId = (Constants?.expoConfig as any)?.extra?.eas?.projectId;
        const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
        if (token) await supabase.from("push_tokens").upsert({ token, user_id: userId, platform: Platform.OS });
      } catch { /* no-op: push unavailable (Expo Go / no projectId) — verified on a dev build */ }
    })();
  }, [userId]);
}
```
- [ ] **Step 4:** call it once in the authenticated tree — in `apps/mobile/app/_layout.tsx`'s `Guard`, add `usePushRegistration(userId)` (get `userId` from `useAuth()`); it self-guards. Then `pnpm --filter @karehan/mobile typecheck` + `lint`. Do NOT commit.

---

# Phase D — UI

### Task 9: wired bell in both headers

**Files:** Create `apps/mobile/src/notifications/NotificationBellButton.tsx`; Modify `(seeker)/_layout.tsx`, `(employer)/_layout.tsx`

- [ ] **Step 1: implement**
```tsx
import { Pressable } from "react-native";
import { useRouter } from "expo-router";
import { NotificationBell } from "../ui/NotificationBell";
import { useNotifications } from "./useNotifications";
export function NotificationBellButton({ to }: { to: string }) {
  const router = useRouter();
  const { unreadCount } = useNotifications();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(to as never)} style={{ paddingHorizontal: 12 }}>
      <NotificationBell unread={unreadCount} />
    </Pressable>
  );
}
```
- [ ] **Step 2:** in each layout replace `headerRight: () => <NotificationBell unread={0} />` with the wired button: `(seeker)/_layout.tsx` → `headerRight: () => <NotificationBellButton to="/(seeker)/notifications" />`; `(employer)/_layout.tsx` → `to="/(employer)/notifications"`. Update the import. typecheck + lint. Do NOT commit.

---

### Task 10: notification centre

**Files:** Create `apps/mobile/src/notifications/NotificationCentre.tsx`, `(seeker)/notifications.tsx`, `(employer)/notifications.tsx`; register hidden routes in both layouts

- [ ] **Step 1: register** `<Tabs.Screen name="notifications" options={{ href: null }} />` in both `_layout.tsx`.
- [ ] **Step 2: shared component** `NotificationCentre.tsx`
```tsx
import { ScrollView, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { notificationRoute } from "@karehan/shared";
import { Display, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useNotifications } from "./useNotifications";

export function NotificationCentre({ settingsHref }: { settingsHref: string }) {
  const t = useTheme(); const router = useRouter();
  const { data, isLoading, markRead, markAllRead } = useNotifications();
  const open = async (n: any) => { if (!n.read) await markRead(n.id); const r = notificationRoute(n); if (r) router.push(r as never); };
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Display style={{ fontSize: t.font.size.display }}>Notifications</Display>
        <Text onPress={markAllRead} style={{ color: t.color.emerald, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Mark all read</Text>
      </View>
      <Text onPress={() => router.push(settingsHref as never)} style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: 6 }}>⚙ Settings</Text>
      {isLoading ? <Text>Loading…</Text> : null}
      {!isLoading && (data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>No notifications yet.</Text> : null}
      {(data ?? []).map((n: any) => (
        <Pressable key={n.id} onPress={() => open(n)}
          style={{ flexDirection: "row", gap: 11, padding: 12, borderRadius: 14, backgroundColor: n.read ? "transparent" : "#FBF6EC" }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: n.read ? "transparent" : t.color.emerald }} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: t.font.size.body, fontWeight: "700" }}>{n.title}</Text>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.muted, marginTop: 1 }}>{n.body}</Text>
            <Text style={{ fontSize: t.font.size.micro, color: t.color.soft ?? t.color.muted, marginTop: 3 }}>{new Date(n.created_at).toLocaleString()}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
```
- [ ] **Step 3: route files**
```tsx
// app/(seeker)/notifications.tsx
import { NotificationCentre } from "../../src/notifications/NotificationCentre";
export default function SeekerNotifications() { return <NotificationCentre settingsHref="/(seeker)/notification-settings" />; }
```
```tsx
// app/(employer)/notifications.tsx
import { NotificationCentre } from "../../src/notifications/NotificationCentre";
export default function EmployerNotifications() { return <NotificationCentre settingsHref="/(employer)/notification-settings" />; }
```
- [ ] **Step 4:** typecheck + lint. Do NOT commit.

---

### Task 11: notification settings

**Files:** Create `apps/mobile/src/notifications/NotificationSettings.tsx`, `(seeker)/notification-settings.tsx`, `(employer)/notification-settings.tsx`; register hidden routes

- [ ] **Step 1: register** `<Tabs.Screen name="notification-settings" options={{ href: null }} />` in both layouts.
- [ ] **Step 2: shared component** `NotificationSettings.tsx` (uses RN `Switch`)
```tsx
import { ScrollView, View, Switch } from "react-native";
import { Display, Text, SectionCard } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useNotificationPreferences } from "./useNotificationPreferences";

function Row({ label, sub, value, onChange, disabled }: { label: string; sub?: string; value: boolean; onChange?: (v: boolean) => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12 }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontSize: t.font.size.body, color: disabled ? t.color.muted : t.color.ink }}>{label}</Text>
        {sub ? <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: t.color.emerald }} />
    </View>
  );
}

export function NotificationSettings() {
  const t = useTheme();
  const { data, set, isLoading } = useNotificationPreferences();
  if (isLoading || !data) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><Text>Loading…</Text></ScrollView>;
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}>
      <Display style={{ fontSize: t.font.size.display }}>Notifications</Display>
      <SectionCard label="General"><Row label="Push notifications" sub="Master switch for this device" value={data.push_enabled} onChange={(v) => set({ push_enabled: v })} /></SectionCard>
      <SectionCard label="What to notify me about">
        <Row label="Application updates" sub="Status changes on your applications" value={data.app_status_updates} onChange={(v) => set({ app_status_updates: v })} />
        <Row label="New applicants" sub="When someone applies to your job" value={data.new_applicants} onChange={(v) => set({ new_applicants: v })} />
        <Row label="Job match alerts · soon" value={false} disabled />
        <Row label="Expiry reminders · soon" value={false} disabled />
      </SectionCard>
    </ScrollView>
  );
}
```
- [ ] **Step 3: route files** (both groups) render `<NotificationSettings />`:
```tsx
// app/(seeker)/notification-settings.tsx
import { NotificationSettings } from "../../src/notifications/NotificationSettings";
export default function SeekerNotificationSettings() { return <NotificationSettings />; }
```
```tsx
// app/(employer)/notification-settings.tsx
import { NotificationSettings } from "../../src/notifications/NotificationSettings";
export default function EmployerNotificationSettings() { return <NotificationSettings />; }
```
- [ ] **Step 4:** typecheck + lint + `pnpm --filter @karehan/mobile test`. Do NOT commit.

---

# Phase E — Integration

### Task 12: trigger + RLS integration tests

**Files:** Create `supabase/tests/notifications.integration.test.ts`

- [ ] **Step 1: write** (mirror the harness: `ws`, env, makeUser/postJob)
```ts
import { createClient } from "@supabase/supabase-js";
const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;
const rnd = () => Math.random().toString(36).slice(2);
async function makeUser(role: "job_seeker" | "employer") {
  const client = createClient(URL, ANON, { realtime: { transport: require("ws") } } as any);
  const email = `${rnd()}@example.com`;
  await client.auth.signUp({ email, password: "Sup3rSecret", options: { data: { role } } });
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}
async function postJob(e: any) {
  const { data } = await e.client.from("jobs").insert({ employer_id: e.id, title: "Dev", employment_type: "full_time", location_mode: "remote", description: "x", application_deadline: "2999-01-01", status: "active" }).select("id").single();
  return data!.id as string;
}

it("apply notifies the employer; status change notifies the seeker; notifications are owner-only", async () => {
  const a = await makeUser("employer"); const s = await makeUser("job_seeker"); const other = await makeUser("job_seeker");
  const jobId = await postJob(a);
  await s.client.from("applications").insert({ job_id: jobId, seeker_id: s.id });
  // employer got an application_received notification
  const { data: empNotifs } = await a.client.from("notifications").select("type, data").eq("user_id", a.id);
  expect(empNotifs!.some((n: any) => n.type === "application_received" && n.data.jobId === jobId)).toBe(true);
  // employer changes status → seeker gets a status_update
  const { data: app } = await a.client.from("applications").select("id").eq("job_id", jobId).single();
  await a.client.from("applications").update({ status: "shortlisted" }).eq("id", app!.id);
  const { data: seekerNotifs } = await s.client.from("notifications").select("type").eq("user_id", s.id);
  expect(seekerNotifs!.some((n: any) => n.type === "status_update")).toBe(true);
  // another user can't read the seeker's notifications
  const { data: leak } = await other.client.from("notifications").select("id").eq("user_id", s.id);
  expect(leak ?? []).toEqual([]);
});

it("push_tokens + preferences are owner-only", async () => {
  const a = await makeUser("job_seeker"); const b = await makeUser("job_seeker");
  await a.client.from("push_tokens").insert({ token: "ExponentPushToken[" + rnd() + "]", user_id: a.id, platform: "ios" });
  const { data: bSees } = await b.client.from("push_tokens").select("token").eq("user_id", a.id);
  expect(bSees ?? []).toEqual([]);
  await a.client.from("notification_preferences").upsert({ user_id: a.id, push_enabled: false });
  const { data: bPrefs } = await b.client.from("notification_preferences").select("user_id").eq("user_id", a.id);
  expect(bPrefs ?? []).toEqual([]);
});
```
- [ ] **Step 2: run** (env exported): `pnpm --filter @karehan/db-tests test:integration` → all pass (existing + 2 new). Investigate real failures; fix triggers/policies via a forward migration if defective. Do NOT commit.

---

### Task 13: full suite green + bundle + smoke

- [ ] **Step 1:** `pnpm -r typecheck && pnpm -r lint && pnpm -r test` → green.
- [ ] **Step 2:** `cd apps/mobile && EXPO_NO_TELEMETRY=1 npx expo export --platform ios --output-dir /tmp/karehan-notifs && cd -` → succeeds; `rm -rf /tmp/karehan-notifs`.
- [ ] **Step 3: manual smoke (dev build):**
  - [ ] As employer, after a seeker applies, the bell shows a count → open centre → "New applicant" → tap routes to the applicant.
  - [ ] Change status → seeker's bell/centre shows "Application update" → tap routes to the job.
  - [ ] Toggle a preference; mark-all-read clears the count.
  - [ ] (Push) on a dev build with `app.send_push_url` configured + `functions serve`, a notification delivers an OS push.
- [ ] **Step 4:** leave uncommitted; report.

---

## Self-review (completed by plan author)

| Spec item | Task(s) |
|-----------|---------|
| notifications + preferences + push_tokens + RLS | 1 |
| notify triggers (application_received, status_update) | 2 |
| pg_net push-invoke (config-gated) | 3 |
| DB types | 4 |
| send-push Edge Function | 5 |
| notificationRoute + shouldSendPush (TDD) | 6 |
| useNotifications (realtime, unread, mark read/all) | 7 |
| preferences hook (lazy default) + push registration | 8 |
| wired bell in both headers | 9 |
| notification centre (read/unread, tap-routes) | 10 |
| preferences screen | 11 |
| RLS + trigger integration tests | 12 |
| green build + smoke | 13 |

**Deferred (correctly absent → TODO.md):** job-match alerts, 48h expiry reminder, email channel, payment alerts.

**Implementer notes:** in-app notifications are created by the DB triggers regardless of prefs; prefs gate push only (Edge Function checks via the same logic as `shouldSendPush`). The push-invoke trigger no-ops unless `app.send_push_url` is set, so local in-app tests pass without push config. `usePushRegistration` self-guards (Expo Go / simulator / no projectId → silently skips). `useAuth().userId` is exposed (no `as any`). Notification centre + settings are shared components behind per-group hidden routes; the bell routes per group.
