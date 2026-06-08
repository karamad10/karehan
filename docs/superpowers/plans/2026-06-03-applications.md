# Applications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **⚠️ GIT RULE (project standing rule):** Do **NOT** run `git add` / `git commit` / `git push`. The user handles all git. End each task by leaving changes in the working tree and reporting. Wherever a step would commit, just verify and stop.

> **⚠️ BRANCH PREREQUISITE:** Builds on Foundation + Profiles + Jobs (currently `feat-phase-number-2`). Needs `jobs`, `job_seeker_profiles`, `work_experience`, `education`, `job_seeker_skills`, `skills`, the `cvs` storage bucket, `useAuth().userId`, the warm-editorial theme + type scale, and `src/jobs/*`. If absent, STOP and tell the user.

**Goal:** Complete the core loop — seekers apply to jobs (profile + CV + optional cover letter) and track status; employers review applicants per job (full profile + CV) and move them through stages — with cross-role RLS scoping employer access to their own applicants.

**Architecture:** A new `applications` table with status enum; RLS that (a) lets seekers manage their own applications and (b) lets employers read/update applications for their own jobs AND read those applicants' profile data + CV. Expo Router screens via TanStack Query, reusing the established UI building blocks + theme. The Apply stub on job-detail gets wired.

**Tech Stack:** Expo SDK 56, Expo Router, Supabase, TanStack Query, react-hook-form + zod, Jest + RNTL.

## Spec reference
Implements `docs/superpowers/specs/2026-06-03-applications-design.md`. Read it first.

## Conventions
- Repo root: `/Users/karam.salloum@new10.com/Library/CloudStorage/OneDrive-New10/Desktop/RepoK/karehan`. Local Supabase running for DB tasks.
- Migrations: `pnpm dlx supabase migration new <name>` → write SQL → `pnpm dlx supabase migration up`. Types: `pnpm dlx supabase gen types typescript --local > packages/shared/src/database.types.ts` (must start with `export type Json =`).
- Integration env: `SUPABASE_URL=http://127.0.0.1:54321`, `SUPABASE_ANON_KEY=<publishable from \`pnpm dlx supabase status\`>`.

## File structure
```
packages/shared/src/
  application-status.ts   # APPLICATION_STATUSES, ApplicationStatus, statusMeta (TDD)
  database.types.ts       # regenerated
apps/mobile/src/
  ui/StatusPill.tsx       # status → label+color (TDD)
  applications/useMyApplications.ts | useApplicationForJob.ts | useApply.ts
  applications/useJobApplicants.ts | useApplicant.ts | useApplicantProfile.ts
apps/mobile/app/(seeker)/
  apply.tsx               # apply screen (hidden route)
  applications.tsx        # Applications list (replace placeholder)
  job-detail.tsx          # wire Apply button (modify)
apps/mobile/app/(employer)/
  applicants.tsx          # jobs w/ counts (replace placeholder)
  job-applicants.tsx      # per-job inbox (hidden route)
  applicant.tsx           # applicant profile + status control (hidden route)
supabase/migrations/      # 2 migrations
supabase/tests/applications.integration.test.ts
```

---

# Phase A — Data model + cross-role RLS

### Task 1: `applications` table + RLS + update-guard

**Files:** `migration new applications`

- [ ] **Step 1: Create + write**
```sql
create type public.application_status as enum ('submitted','under_review','shortlisted','rejected','hired');

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  seeker_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  cover_letter text,
  status public.application_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, seeker_id)
);
create index applications_job_idx on public.applications(job_id);
create index applications_seeker_idx on public.applications(seeker_id);

create trigger applications_set_updated_at before update on public.applications
  for each row execute function public.set_updated_at();

alter table public.applications enable row level security;

-- seeker: read/insert own; withdraw (delete) only while submitted
create policy "seeker reads own applications" on public.applications
  for select to authenticated using (seeker_id = auth.uid());
create policy "seeker applies" on public.applications
  for insert to authenticated with check (seeker_id = auth.uid());
create policy "seeker withdraws submitted" on public.applications
  for delete to authenticated using (seeker_id = auth.uid() and status = 'submitted');

-- employer: read + update applications to their own jobs
create policy "employer reads applicants" on public.applications
  for select to authenticated using (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));
create policy "employer updates applicant status" on public.applications
  for update to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()))
  with check (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));

-- guard: a non-seeker (employer) update may only change status
create or replace function public.guard_application_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from old.seeker_id then
    new.job_id := old.job_id;
    new.seeker_id := old.seeker_id;
    new.cover_letter := old.cover_letter;
  end if;
  return new;
end; $$;
create trigger applications_guard_update before update on public.applications
  for each row execute function public.guard_application_update();
```

- [ ] **Step 2: Apply + verify** — `migration up`; confirm enum, table (+ unique + indexes + 2 triggers), and the 5 policies. Do NOT commit.

---

### Task 2: cross-role applicant-read policies + CV storage policy

**Files:** `migration new applicant_access`

- [ ] **Step 1: Create + write**
```sql
-- employer can read an applicant's profile data IFF that seeker applied to one of the employer's jobs
create policy "employer reads applicant profile" on public.profiles
  for select to authenticated using (
    role = 'job_seeker' and exists (
      select 1 from public.applications a join public.jobs j on a.job_id = j.id
      where a.seeker_id = profiles.id and j.employer_id = auth.uid()));

create policy "employer reads applicant seeker_profile" on public.job_seeker_profiles
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = job_seeker_profiles.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant experience" on public.work_experience
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = work_experience.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant education" on public.education
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = education.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant skills link" on public.job_seeker_skills
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = job_seeker_skills.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant skill names" on public.skills
  for select to authenticated using (exists (
    select 1 from public.job_seeker_skills jss
    join public.applications a on a.seeker_id = jss.profile_id
    join public.jobs j on a.job_id = j.id
    where jss.skill_id = skills.id and j.employer_id = auth.uid()));

-- employer can read an applicant's CV object in the private cvs bucket
create policy "employer reads applicant cv" on storage.objects
  for select to authenticated using (
    bucket_id = 'cvs' and exists (
      select 1 from public.applications a join public.jobs j on a.job_id = j.id
      where a.seeker_id::text = (storage.foldername(name))[1] and j.employer_id = auth.uid()));
```

- [ ] **Step 2: Apply + verify** — `migration up`; confirm the 6 table policies + the storage policy exist (alongside the existing owner policies). Do NOT commit.

---

### Task 3: regenerate types

- [ ] **Step 1:** `pnpm dlx supabase gen types typescript --local > packages/shared/src/database.types.ts` (starts with `export type Json =`).
- [ ] **Step 2:** confirm `applications` + `application_status` present; `pnpm --filter @karehan/shared typecheck` clean. Do NOT commit.

---

# Phase B — Shared status helper + StatusPill

### Task 4: `statusMeta` (shared, TDD) + `StatusPill` (mobile, TDD)

**Files:** Create `packages/shared/src/application-status.ts` (+ index export), test; Create `apps/mobile/src/ui/StatusPill.tsx` (+ ui index), test.

- [ ] **Step 1: Failing shared test** `packages/shared/src/__tests__/application-status.test.ts`:
```ts
import { statusMeta, APPLICATION_STATUSES } from "../application-status";
it("lists the five statuses", () => { expect(APPLICATION_STATUSES).toEqual(["submitted","under_review","shortlisted","rejected","hired"]); });
it("maps status to a label + variant", () => {
  expect(statusMeta("submitted").label).toBe("Submitted");
  expect(statusMeta("under_review").label).toBe("Under review");
  expect(statusMeta("hired").variant).toBe("hired");
  expect(statusMeta("rejected").label).toBe("Not selected");
});
```
- [ ] **Step 2: Run → fail** (`pnpm --filter @karehan/shared test application-status`).
- [ ] **Step 3: Implement** `packages/shared/src/application-status.ts`:
```ts
export const APPLICATION_STATUSES = ["submitted","under_review","shortlisted","rejected","hired"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type StatusVariant = "neutral" | "review" | "shortlist" | "rejected" | "hired";
export function statusMeta(s: ApplicationStatus): { label: string; variant: StatusVariant } {
  switch (s) {
    case "submitted": return { label: "Submitted", variant: "neutral" };
    case "under_review": return { label: "Under review", variant: "review" };
    case "shortlisted": return { label: "Shortlisted", variant: "shortlist" };
    case "rejected": return { label: "Not selected", variant: "rejected" };
    case "hired": return { label: "Hired", variant: "hired" };
  }
}
```
- [ ] **Step 4:** add `export * from "./application-status";` to `index.ts`; run → pass.
- [ ] **Step 5: Failing mobile test** `apps/mobile/src/ui/__tests__/StatusPill.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react-native";
import { StatusPill } from "../StatusPill";
it("renders the status label", () => {
  render(<StatusPill status="under_review" />);
  expect(screen.getByText("Under review")).toBeOnTheScreen();
});
```
- [ ] **Step 6: Run → fail.**
- [ ] **Step 7: Implement** `apps/mobile/src/ui/StatusPill.tsx`:
```tsx
import { View } from "react-native";
import { statusMeta, type ApplicationStatus } from "@karehan/shared";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

const COLORS: Record<string, { bg: string; fg: string }> = {
  neutral: { bg: "#EFE9DF", fg: "#7A6F59" },
  review: { bg: "#FBEFD8", fg: "#BC8118" },
  shortlist: { bg: "#E3EDE6", fg: "#164C3F" },
  rejected: { bg: "#F3DEDA", fg: "#B4453A" },
  hired: { bg: "#1F6F5C", fg: "#FFFFFF" },
};
export function StatusPill({ status }: { status: ApplicationStatus }) {
  const t = useTheme();
  const { label, variant } = statusMeta(status);
  const c = COLORS[variant];
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 9, alignSelf: "flex-start" }}>
      <Text style={{ color: c.fg, fontSize: t.font.size.micro, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}
```
Add `export * from "./StatusPill";` to `src/ui/index.ts`. Run → pass; typecheck. Do NOT commit.

---

# Phase C — Seeker

### Task 5: Seeker application hooks

**Files:** Create `apps/mobile/src/applications/useMyApplications.ts`, `useApplicationForJob.ts`, `useApply.ts`

- [ ] **Step 1: `useMyApplications.ts`**
```tsx
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
export function useMyApplications() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["my-applications", uid], enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("applications")
        .select("id, status, created_at, job_id, jobs(title, employer_profiles(company_name))")
        .eq("seeker_id", uid!).order("created_at", { ascending: false });
      return (data ?? []).map((a: any) => ({ id: a.id, status: a.status, created_at: a.created_at, job_id: a.job_id, title: a.jobs?.title, company: a.jobs?.employer_profiles?.company_name }));
    },
  });
  async function withdraw(id: string) {
    const { error } = await supabase.from("applications").delete().eq("id", id);
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["my-applications", uid] });
  }
  return { uid, ...query, withdraw };
}
```
- [ ] **Step 2: `useApplicationForJob.ts`** (job-detail uses this to know if applied)
```tsx
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
export function useApplicationForJob(jobId?: string) {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  return useQuery({
    queryKey: ["application-for-job", uid, jobId], enabled: !!uid && !!jobId,
    queryFn: async () => {
      const { data } = await supabase.from("applications").select("id, status").eq("seeker_id", uid!).eq("job_id", jobId!).maybeSingle();
      return data;
    },
  });
}
```
- [ ] **Step 3: `useApply.ts`**
```tsx
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
export function useApply() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  async function apply(jobId: string, coverLetter: string) {
    if (!uid) return { error: "Not signed in" };
    const { error } = await supabase.from("applications").insert({ job_id: jobId, seeker_id: uid, cover_letter: coverLetter || null });
    if (error) return { error: error.message };
    qc.invalidateQueries({ queryKey: ["application-for-job", uid, jobId] });
    qc.invalidateQueries({ queryKey: ["my-applications", uid] });
    return {};
  }
  return { apply };
}
```
- [ ] **Step 4:** `pnpm --filter @karehan/mobile typecheck`. Do NOT commit.

---

### Task 6: Apply screen + wire the job-detail Apply button

**Files:** Create `apps/mobile/app/(seeker)/apply.tsx`; Modify `apps/mobile/app/(seeker)/_layout.tsx` (register `apply` hidden), `apps/mobile/app/(seeker)/job-detail.tsx` (wire button)

- [ ] **Step 1: Register hidden route** in `(seeker)/_layout.tsx`: `<Tabs.Screen name="apply" options={{ href: null }} />`.
- [ ] **Step 2: Apply screen** `apply.tsx`
```tsx
import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen, Display, Text, Input, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useApply } from "../../src/applications/useApply";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";

export default function Apply() {
  const t = useTheme(); const router = useRouter();
  const { jobId, title } = useLocalSearchParams<{ jobId: string; title?: string }>();
  const { apply } = useApply();
  const { data } = useSeekerProfile();
  const [cover, setCover] = useState(""); const [submitting, setSubmitting] = useState(false); const [error, setError] = useState<string>();
  const hasCv = !!data?.seeker?.cv_url;
  const onSubmit = async () => {
    setSubmitting(true); const { error } = await apply(jobId, cover); setSubmitting(false);
    if (error) setError(error); else router.back();
  };
  return (
    <Screen>
      <Display style={{ fontSize: t.font.size.display }}>Apply</Display>
      <Text style={{ color: t.color.muted }}>{title ? `for ${title}` : ""} — using your profile{hasCv ? " + CV" : ""}.</Text>
      {!hasCv ? <Text style={{ color: t.color.ochre, fontSize: t.font.size.meta }}>Add a CV in your profile to strengthen your application (optional).</Text> : null}
      <Input label="Cover letter (optional)" value={cover} onChangeText={setCover} />
      {error ? <Text style={{ color: t.color.danger }}>{error}</Text> : null}
      <Button label="Submit application" accent="seeker" loading={submitting} onPress={onSubmit} />
    </Screen>
  );
}
```
- [ ] **Step 3: Wire the Apply button** in `job-detail.tsx`. Replace the stub `<Button label="Apply — coming soon" disabled .../>` with:
```tsx
// add imports
import { useApplicationForJob } from "../../src/applications/useApplicationForJob";
import { useMyApplications } from "../../src/applications/useMyApplications";
import { StatusPill } from "../../src/ui";
import { useRouter } from "expo-router";
// inside component:
const router = useRouter();
const { data: myApp } = useApplicationForJob(id);
const { withdraw } = useMyApplications();
// replace the apply button block with:
{myApp ? (
  <>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={{ color: t.color.muted }}>Applied ·</Text><StatusPill status={myApp.status} />
    </View>
    {myApp.status === "submitted" ? <Button label="Withdraw" accent="seeker" onPress={async () => { await withdraw(myApp.id); }} /> : null}
  </>
) : (
  <Button label="Apply" accent="seeker" onPress={() => router.push({ pathname: "/(seeker)/apply", params: { jobId: j.id, title: j.title } })} />
)}
```
(Ensure `View`, `Text`, `useTheme` are imported — they already are in job-detail.)
- [ ] **Step 4:** typecheck + lint. Do NOT commit.

---

### Task 7: Applications tab

**Files:** Modify `apps/mobile/app/(seeker)/applications.tsx`

- [ ] **Step 1: Implement**
```tsx
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Display, Text, SectionCard, StatusPill } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useMyApplications } from "../../src/applications/useMyApplications";

export default function Applications() {
  const t = useTheme(); const router = useRouter();
  const { data, isLoading, withdraw } = useMyApplications();
  if (isLoading) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><Text>Loading…</Text></ScrollView>;
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: t.font.size.display }}>Applications</Display>
      {(data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>You haven't applied to any jobs yet.</Text> : null}
      {(data ?? []).map((a: any) => (
        <SectionCard key={a.id} label="" >
          <Text style={{ fontSize: t.font.size.title, fontWeight: "700" }} onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: a.job_id } })}>{a.title}</Text>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: 8 }}>{a.company}</Text>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <StatusPill status={a.status} />
            {a.status === "submitted" ? <Text onPress={() => withdraw(a.id)} style={{ color: t.color.danger, fontSize: t.font.size.micro }}>Withdraw</Text> : <Text style={{ color: t.color.soft ?? t.color.muted, fontSize: t.font.size.micro }}>{new Date(a.created_at).toLocaleDateString()}</Text>}
          </View>
        </SectionCard>
      ))}
    </ScrollView>
  );
}
```
(`SectionCard` with an empty label renders just the body — if it requires a non-empty label, pass `label={a.company?.toUpperCase() ?? "APPLICATION"}` instead and drop the company line. Adjust to whatever `SectionCard` supports; keep it clean.)
- [ ] **Step 2:** typecheck + lint + test. Do NOT commit.

---

# Phase D — Employer

### Task 8: Employer application hooks

**Files:** Create `apps/mobile/src/applications/useJobApplicants.ts`, `useApplicantProfile.ts`, `useApplicant.ts`

- [ ] **Step 1: `useJobApplicants.ts`** (inbox for a job) + counts helper
```tsx
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
export function useJobApplicants(jobId?: string) {
  return useQuery({
    queryKey: ["job-applicants", jobId], enabled: !!jobId,
    queryFn: async () => {
      const { data } = await supabase.from("applications")
        .select("id, status, created_at, seeker_id, profiles(full_name, avatar_url), job_seeker_profiles(headline)")
        .eq("job_id", jobId!).order("created_at", { ascending: false });
      return (data ?? []).map((a: any) => ({ id: a.id, status: a.status, created_at: a.created_at, seeker_id: a.seeker_id, name: a.profiles?.full_name, avatar_url: a.profiles?.avatar_url, headline: a.job_seeker_profiles?.headline }));
    },
  });
}
```
- [ ] **Step 2: `useApplicantProfile.ts`** (full applicant profile — employer-readable via RLS)
```tsx
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
export function useApplicantProfile(seekerId?: string) {
  return useQuery({
    queryKey: ["applicant-profile", seekerId], enabled: !!seekerId,
    queryFn: async () => {
      const [{ data: base }, { data: seeker }, { data: exp }, { data: edu }, { data: skills }] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url").eq("id", seekerId!).single(),
        supabase.from("job_seeker_profiles").select("*").eq("profile_id", seekerId!).single(),
        supabase.from("work_experience").select("*").eq("profile_id", seekerId!).order("start_date", { ascending: false }),
        supabase.from("education").select("*").eq("profile_id", seekerId!).order("end_year", { ascending: false }),
        supabase.from("job_seeker_skills").select("skill_id, skills(name)").eq("profile_id", seekerId!),
      ]);
      return { base, seeker, experience: exp ?? [], education: edu ?? [], skills: (skills ?? []).map((s: any) => ({ id: s.skill_id, name: s.skills?.name })) };
    },
  });
}
```
- [ ] **Step 3: `useApplicant.ts`** (the application + status mutation + CV signed url)
```tsx
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import type { ApplicationStatus } from "@karehan/shared";
export function useApplicant(applicationId?: string) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["applicant", applicationId], enabled: !!applicationId,
    queryFn: async () => {
      const { data: app } = await supabase.from("applications").select("id, status, cover_letter, seeker_id, job_id").eq("id", applicationId!).single();
      let cvUrl: string | undefined;
      if (app?.seeker_id) {
        const { data: signed } = await supabase.storage.from("cvs").createSignedUrl(`${app.seeker_id}/cv.pdf`, 120);
        cvUrl = signed?.signedUrl;
      }
      return { app, cvUrl };
    },
  });
  async function setStatus(status: ApplicationStatus) {
    if (!applicationId) return;
    await supabase.from("applications").update({ status }).eq("id", applicationId);
    qc.invalidateQueries({ queryKey: ["applicant", applicationId] });
  }
  return { ...query, setStatus };
}
```
- [ ] **Step 4:** typecheck. Do NOT commit.

---

### Task 9: Applicants tab (jobs w/ counts) + per-job inbox

**Files:** Modify `apps/mobile/app/(employer)/applicants.tsx`; Create `apps/mobile/app/(employer)/job-applicants.tsx`; Modify `(employer)/_layout.tsx` (register `job-applicants`, `applicant` hidden)

- [ ] **Step 1: Register hidden routes** in `(employer)/_layout.tsx`: `<Tabs.Screen name="job-applicants" options={{ href: null }} />` and `<Tabs.Screen name="applicant" options={{ href: null }} />`.
- [ ] **Step 2: Applicants tab** `applicants.tsx` — employer's jobs with applicant counts → tap → inbox
```tsx
import { useQuery } from "@tanstack/react-query";
import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Display, Text, SectionCard } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useAuth } from "../../src/auth/useAuth";

export default function Applicants() {
  const t = useTheme(); const router = useRouter();
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const { data, isLoading } = useQuery({
    queryKey: ["jobs-with-counts", uid], enabled: !!uid,
    queryFn: async () => {
      const { data: jobs } = await supabase.from("jobs").select("id, title, applications(count)").eq("employer_id", uid!).order("created_at", { ascending: false });
      return (jobs ?? []).map((j: any) => ({ id: j.id, title: j.title, count: j.applications?.[0]?.count ?? 0 }));
    },
  });
  if (isLoading) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><Text>Loading…</Text></ScrollView>;
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: t.font.size.display }}>Applicants</Display>
      {(data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>No jobs yet.</Text> : null}
      {(data ?? []).map((j: any) => (
        <SectionCard key={j.id} label={`${j.count} applicant${j.count === 1 ? "" : "s"}`} action="View" onAction={() => router.push({ pathname: "/(employer)/job-applicants", params: { jobId: j.id, title: j.title } })}>
          <Text style={{ fontSize: t.font.size.title, fontWeight: "700" }}>{j.title}</Text>
        </SectionCard>
      ))}
    </ScrollView>
  );
}
```
- [ ] **Step 3: Inbox** `job-applicants.tsx` (approved card layout)
```tsx
import { ScrollView, View, Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Display, Text, SectionCard, Avatar, StatusPill } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useJobApplicants } from "../../src/applications/useJobApplicants";

export default function JobApplicants() {
  const t = useTheme(); const router = useRouter();
  const { jobId, title } = useLocalSearchParams<{ jobId: string; title?: string }>();
  const { data, isLoading } = useJobApplicants(jobId);
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: t.font.size.display }}>Applicants</Display>
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{title}</Text>
      {isLoading ? <Text>Loading…</Text> : null}
      {!isLoading && (data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>No applicants yet.</Text> : null}
      {(data ?? []).map((a: any) => (
        <Pressable key={a.id} onPress={() => router.push({ pathname: "/(employer)/applicant", params: { applicationId: a.id } })}>
          <SectionCard label="">
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <Avatar uri={a.avatar_url} monogram={(a.name?.[0] ?? "•").toUpperCase()} size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: t.font.size.body, fontWeight: "700" }}>{a.name ?? "Applicant"}</Text>
                <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{a.headline ?? ""}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 11 }}>
              <StatusPill status={a.status} />
              <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{new Date(a.created_at).toLocaleDateString()}</Text>
            </View>
          </SectionCard>
        </Pressable>
      ))}
    </ScrollView>
  );
}
```
- [ ] **Step 4:** typecheck + lint. Do NOT commit.

---

### Task 10: Applicant profile screen + status control + CV

**Files:** Create `apps/mobile/app/(employer)/applicant.tsx`

- [ ] **Step 1: Implement** (read-only profile via the building blocks + CV signed-URL preview link + status segmented control)
```tsx
import { ScrollView, View, Pressable, Linking } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Display, Text, SectionCard, Chip, Avatar, TimelineItem, StatusPill, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useApplicant } from "../../src/applications/useApplicant";
import { useApplicantProfile } from "../../src/applications/useApplicantProfile";
import { APPLICATION_STATUSES, statusMeta, type ApplicationStatus } from "@karehan/shared";

export default function ApplicantScreen() {
  const t = useTheme();
  const { applicationId } = useLocalSearchParams<{ applicationId: string }>();
  const { data: appData, isLoading, setStatus } = useApplicant(applicationId);
  const seekerId = appData?.app?.seeker_id;
  const { data: prof } = useApplicantProfile(seekerId);
  if (isLoading || !appData?.app) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><Text>Loading…</Text></ScrollView>;
  const current = appData.app.status as ApplicationStatus;
  const name = prof?.base?.full_name ?? "Applicant";
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar uri={prof?.base?.avatar_url} monogram={(name[0] ?? "•").toUpperCase()} />
        <View style={{ flex: 1 }}>
          <Display style={{ fontSize: t.font.size.lg }}>{name}</Display>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{prof?.seeker?.headline ?? ""}</Text>
        </View>
        <StatusPill status={current} />
      </View>

      <SectionCard label="Set status">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {APPLICATION_STATUSES.map((s) => (
            <Pressable key={s} onPress={() => setStatus(s)}>
              <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: t.radius.pill, borderWidth: 1, borderColor: s === current ? t.color.indigo : t.color.line, backgroundColor: s === current ? t.color.indigoTint : "transparent" }}>
                <Text style={{ fontSize: t.font.size.meta, color: s === current ? t.color.indigoDeep : t.color.muted }}>{statusMeta(s).label}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </SectionCard>

      {appData.cvUrl ? <Button label="Open CV" accent="employer" onPress={() => Linking.openURL(appData.cvUrl!)} /> : <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>No CV provided.</Text>}
      {appData.app.cover_letter ? <SectionCard label="Cover letter"><Text style={{ color: "#4A4339" }}>{appData.app.cover_letter}</Text></SectionCard> : null}
      {prof?.seeker?.bio ? <SectionCard label="About"><Text style={{ color: "#4A4339" }}>{prof.seeker.bio}</Text></SectionCard> : null}
      {(prof?.experience ?? []).length ? <SectionCard label="Experience">{prof!.experience.map((e: any) => <TimelineItem key={e.id} title={e.title} meta={`${e.company} · ${e.start_date?.slice(0,4)}`} />)}</SectionCard> : null}
      {(prof?.education ?? []).length ? <SectionCard label="Education">{prof!.education.map((e: any) => <TimelineItem key={e.id} title={e.degree || e.institution} meta={`${e.institution} · ${e.end_year ?? ""}`} />)}</SectionCard> : null}
      {(prof?.skills ?? []).length ? <SectionCard label="Skills"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{prof!.skills.map((s: any) => <Chip key={s.id} label={s.name} />)}</View></SectionCard> : null}
    </ScrollView>
  );
}
```
- [ ] **Step 2:** typecheck + lint. Do NOT commit.

---

# Phase E — Integration

### Task 11: RLS integration tests

**Files:** Create `supabase/tests/applications.integration.test.ts`

- [ ] **Step 1: Write** (mirror the harness: `ws` transport, env, makeUser). Employer A posts a job; seeker applies; A reads applicant + profile + can't be edited by B; seeker can't apply twice; withdraw rules.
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
async function postJob(emp: any) {
  const { data } = await emp.client.from("jobs").insert({ employer_id: emp.id, title: "Dev", employment_type: "full_time", location_mode: "remote", description: "x", application_deadline: "2999-01-01", status: "active" }).select("id").single();
  return data!.id as string;
}

it("seeker applies once; employer A reads it + applicant profile; employer B cannot", async () => {
  const a = await makeUser("employer"); const b = await makeUser("employer"); const s = await makeUser("job_seeker");
  const jobId = await postJob(a);
  const { error: e1 } = await s.client.from("applications").insert({ job_id: jobId, seeker_id: s.id });
  expect(e1).toBeNull();
  const { error: e2 } = await s.client.from("applications").insert({ job_id: jobId, seeker_id: s.id }); // duplicate
  expect(e2).not.toBeNull();
  const { data: aSees } = await a.client.from("applications").select("id").eq("job_id", jobId);
  expect(aSees!.length).toBe(1);
  const { data: aReadsProfile } = await a.client.from("job_seeker_profiles").select("profile_id").eq("profile_id", s.id);
  expect(aReadsProfile!.length).toBe(1);
  const { data: bSees } = await b.client.from("applications").select("id").eq("job_id", jobId);
  expect(bSees ?? []).toEqual([]);
  const { data: bReadsProfile } = await b.client.from("job_seeker_profiles").select("profile_id").eq("profile_id", s.id);
  expect(bReadsProfile ?? []).toEqual([]); // B has no application from this seeker
});

it("employer updates status; cover_letter is guarded; seeker withdraws only while submitted", async () => {
  const a = await makeUser("employer"); const s = await makeUser("job_seeker");
  const jobId = await postJob(a);
  await s.client.from("applications").insert({ job_id: jobId, seeker_id: s.id, cover_letter: "hi" });
  const { data: app } = await a.client.from("applications").select("id").eq("job_id", jobId).single();
  // employer sets status + tries to change cover_letter → status changes, cover_letter preserved by guard
  await a.client.from("applications").update({ status: "shortlisted", cover_letter: "tampered" }).eq("id", app!.id);
  const { data: after } = await a.client.from("applications").select("status, cover_letter").eq("id", app!.id).single();
  expect(after!.status).toBe("shortlisted");
  expect(after!.cover_letter).toBe("hi");
  // seeker can't withdraw once not submitted
  const { data: del } = await s.client.from("applications").delete().eq("id", app!.id).select("id");
  expect(del ?? []).toEqual([]);
});
```
- [ ] **Step 2: Run** (env exported): `pnpm --filter @karehan/db-tests test:integration` → all pass (existing + new). Investigate real failures; fix with a forward migration if a policy is wrong. Do NOT commit.

---

### Task 12: Full suite green + bundle + smoke

- [ ] **Step 1:** `pnpm -r typecheck && pnpm -r lint && pnpm -r test` → green.
- [ ] **Step 2:** `cd apps/mobile && EXPO_NO_TELEMETRY=1 npx expo export --platform ios --output-dir /tmp/karehan-applications && cd -` → succeeds; then `rm -rf /tmp/karehan-applications`.
- [ ] **Step 3: Manual smoke (dev build):**
  - [ ] Seeker opens a job → Apply → submit → button shows "Applied · Submitted"; appears in Applications.
  - [ ] Seeker withdraws (Submitted) → gone, can re-apply.
  - [ ] Employer → Applicants → job → applicant → sees profile + CV + cover letter; sets status → seeker's Applications reflects it.
- [ ] **Step 4:** leave uncommitted; report.

---

## Self-review (completed by plan author)

| Spec item | Task(s) |
|-----------|---------|
| `applications` table + status enum + unique | 1 |
| applications RLS (seeker own; employer read/update own-jobs) + withdraw-when-submitted | 1 |
| update-guard (employer changes status only) | 1 |
| cross-role applicant profile read policies (5 tables + skills) | 2 |
| CV storage read policy | 2 |
| DB types | 3 |
| status helper + StatusPill | 4 |
| one-tap apply (+ optional cover letter, CV nudge) | 5, 6 |
| Apply button wiring (apply / applied·status / withdraw) | 6 |
| seeker Applications list + withdraw | 7 |
| employer hooks (applicants, applicant profile, status) | 8 |
| Applicants tab (jobs w/ counts) + per-job inbox | 9 |
| applicant profile view + CV preview + status control | 10 |
| RLS integration tests | 11 |
| green build + smoke | 12 |

**Deferred (correctly absent):** applicant notes, status push, enforced order, messaging.

**Implementer notes:** `useAuth().userId` is exposed (no `as any`). Supabase embedded selects (`jobs(...)`, `profiles(...)`, `applications(count)`) return loosely-typed shapes — `(x: any)` mapping is consistent with the codebase. If `SectionCard` requires a non-empty `label`, pass a sensible label rather than `""`. Employer CV open uses a signed URL via `Linking.openURL` (works without react-native-pdf; in-app PDF view can reuse the seeker `cv-view` approach later).
