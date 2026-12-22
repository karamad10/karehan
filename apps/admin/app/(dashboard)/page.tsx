import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  CreditCard,
  EyeOff,
  Scale,
  FileText,
  Flag,
  Megaphone,
  Tags,
  TriangleAlert,
  UserPlus,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import { bucketByDay, countByTier, trendDelta } from "@talentsouq/shared";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/lib/requireAdmin";
import { getAttention, waitedFor } from "@/lib/attention";
import { fmtAgo, greeting, ROLE_LABEL } from "@/lib/format";
import { EmptyState, KpiCard, PageHeader, Panel, Pill } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { setJobHidden } from "./jobs/actions";

const daysAgoISO = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
const sumLast = (b: { count: number }[], from: number, to?: number) => b.slice(from, to).reduce((a, x) => a + x.count, 0);

type Todo = { icon: LucideIcon; text: React.ReactNode; href: string; action: string; urgent?: boolean };

function TodoRow({ todo }: { todo: Todo }) {
  const Icon = todo.icon;
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
      <span className={`grid h-9 w-9 flex-none place-items-center rounded-sm ${todo.urgent ? "bg-dangerTint text-danger" : "bg-primaryTint text-onPrimaryTint"}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 text-[15px] text-ink">{todo.text}</div>
      <Link href={todo.href} className={todo.urgent ? "btn-primary" : "btn-secondary"}>
        {todo.action} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </li>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireAdmin();
  const { error } = await searchParams;
  const db = supabaseAdmin();
  const attention = await getAttention();
  const twoWeeksAgo = daysAgoISO(14);

  const [{ data: uTs }, { data: jTs }, { data: aTs }, { data: subsRaw }, { data: newestPeople }, { data: newestJobs }] = await Promise.all([
    db.from("profiles").select("created_at").gte("created_at", twoWeeksAgo).neq("role", "admin"),
    db.from("jobs").select("created_at").gte("created_at", twoWeeksAgo),
    db.from("applications").select("created_at").gte("created_at", twoWeeksAgo),
    db.from("subscriptions").select("status, plan, billing_cycle"),
    db.from("profiles").select("id, full_name, email, role, created_at").neq("role", "admin").order("created_at", { ascending: false }).limit(6),
    db
      .from("jobs")
      .select("id, title, location_text, created_at, employer_profiles(company_name)")
      .eq("status", "active")
      .eq("hidden_by_admin", false)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const week = (rows: { created_at: string }[] | null) => {
    const days = bucketByDay(rows ?? [], 14);
    const now = sumLast(days, -7);
    const before = sumLast(days, -14, -7);
    return { now, before, trend: before > 0 ? trendDelta(now, before) : undefined, spark: days.slice(-7).map((d) => d.count) };
  };
  const people = week(uTs as { created_at: string }[] | null);
  const jobs = week(jTs as { created_at: string }[] | null);
  const apps = week(aTs as { created_at: string }[] | null);
  const tiers = countByTier((subsRaw ?? []) as { status: string | null; plan: string | null; billing_cycle: string | null }[]);

  const todos: Todo[] = [];
  if (attention.maintenanceOn) {
    todos.push({
      icon: TriangleAlert,
      urgent: true,
      text: <><strong className="font-medium">Maintenance mode is on.</strong> Nobody except admins can use the app until it&rsquo;s turned off.</>,
      href: "/health#app-switches",
      action: "Open app status",
    });
  }
  if (attention.openReports > 0) {
    todos.push({
      icon: Flag,
      urgent: attention.oldestReportHours >= 20,
      text: (
        <>
          <strong className="font-medium">
            {attention.openReports} report{attention.openReports === 1 ? "" : "s"} waiting.
          </strong>{" "}
          {attention.oldestReportAt ? <>The oldest came in {waitedFor(attention.oldestReportAt)} ago. </> : null}
          The app stores require us to handle each one within 24 hours.
        </>
      ),
      href: "/reports",
      action: "Review reports",
    });
  }
  if (attention.skillsToReview > 0) {
    todos.push({
      icon: Tags,
      text: <><strong className="font-medium">{attention.skillsToReview} new skill{attention.skillsToReview === 1 ? "" : "s"}</strong> typed in by users {attention.skillsToReview === 1 ? "is" : "are"} waiting. Keep the good ones, delete the rest.</>,
      href: "/content#custom-skills",
      action: "Review skills",
    });
  }
  if (attention.criteriaToReview > 0) {
    todos.push({
      icon: Scale,
      text: <><strong className="font-medium">{attention.criteriaToReview} job{attention.criteriaToReview === 1 ? " sets" : "s set"} gender, nationality or another protected trait.</strong> Check {attention.criteriaToReview === 1 ? "it's" : "each is"} a genuine requirement.</>,
      href: "/jobs?review=true",
      action: "Review jobs",
    });
  }
  if (attention.hiddenJobs > 0) {
    todos.push({
      icon: EyeOff,
      text: <><strong className="font-medium">{attention.hiddenJobs} job{attention.hiddenJobs === 1 ? " is" : "s are"} hidden</strong> from the app. Check whether any can be shown again.</>,
      href: "/jobs?hidden=true",
      action: "See hidden jobs",
    });
  }

  type Person = { id: string; full_name: string | null; email: string; role: string; created_at: string };
  type Job = { id: string; title: string; location_text: string | null; created_at: string; employer_profiles: { company_name: string | null } | null };
  const firstName = (user.email ?? "").split("@")[0]?.split(/[._-]/)[0] ?? "";

  return (
    <div className="flex flex-col gap-7">
      {error === "role" ? (
        <p role="alert" data-testid="role-notice" className="rounded-md bg-dangerTint px-4 py-3 text-sm text-danger">
          Your admin role ({user.adminRole}) can&apos;t open that page or make that change. Ask an owner if you need it.
        </p>
      ) : null}
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Dubai" })}
        title={`${greeting()}${firstName ? `, ${firstName.charAt(0).toUpperCase()}${firstName.slice(1)}` : ""}`}
        description="Here's what needs you today, and how TalentSouq did this week."
        actions={
          <>
            <Link href="/broadcasts" className="btn-secondary"><Megaphone size={16} aria-hidden="true" /> Send an announcement</Link>
            <Link href="/analytics" className="btn-secondary"><BarChart3 size={16} aria-hidden="true" /> See insights</Link>
          </>
        }
      />

      <Panel title="Needs your attention" icon={todos.length ? Flag : CheckCircle2}>
        {todos.length === 0 ? (
          <div className="flex items-center gap-3 text-[15px] text-success">
            <CheckCircle2 size={20} aria-hidden="true" />
            You&rsquo;re all caught up. Nothing needs you right now.
          </div>
        ) : (
          <ul className="divide-y divide-lineSoft">
            {todos.map((t) => (
              <TodoRow key={t.href} todo={t} />
            ))}
          </ul>
        )}
      </Panel>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl text-ink">This week</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard icon={UserPlus} label="New people" value={people.now.toLocaleString()} sub={`${people.before} the week before`} delta={people.trend} spark={people.spark} href="/users" />
          <KpiCard icon={Briefcase} label="New jobs" value={jobs.now.toLocaleString()} sub={`${jobs.before} the week before`} delta={jobs.trend} spark={jobs.spark} href="/jobs" />
          <KpiCard icon={FileText} label="Applications" value={apps.now.toLocaleString()} sub={`${apps.before} the week before`} delta={apps.trend} spark={apps.spark} href="/analytics" />
          <KpiCard icon={CreditCard} label="Paying employers" value={tiers.total.toLocaleString()} sub={`${tiers.basic} Basic · ${tiers.premium} Premium`} accent href="/analytics#money" />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Newest people" icon={UserPlus} actions={<Link href="/users" className="btn-ghost">See everyone <ArrowRight size={15} aria-hidden="true" /></Link>}>
          {(newestPeople ?? []).length === 0 ? (
            <EmptyState title="No one has signed up yet" />
          ) : (
            <ul className="divide-y divide-lineSoft">
              {((newestPeople ?? []) as Person[]).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{p.full_name || "No name yet"}</div>
                    <div className="truncate text-sm text-muted">{p.email}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Pill tone={p.role === "employer" ? "warn" : "info"}>{ROLE_LABEL[p.role] ?? p.role}</Pill>
                    <span className="text-xs text-muted">{fmtAgo(p.created_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Newest jobs"
          icon={Briefcase}
          description="Live in the app now."
          actions={<Link href="/jobs" className="btn-ghost">See all jobs <ArrowRight size={15} aria-hidden="true" /></Link>}
        >
          {(newestJobs ?? []).length === 0 ? (
            <EmptyState title="No live jobs yet" />
          ) : (
            <ul className="divide-y divide-lineSoft">
              {((newestJobs ?? []) as unknown as Job[]).map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{j.title}</div>
                    <div className="truncate text-sm text-muted">
                      {[j.employer_profiles?.company_name, j.location_text].filter(Boolean).join(" · ") || "No company or place"} · {fmtAgo(j.created_at)}
                    </div>
                  </div>
                  <form action={setJobHidden}>
                    <input type="hidden" name="id" value={j.id} />
                    <input type="hidden" name="hidden" value="true" />
                    <input type="hidden" name="reason" value="Hidden from Home" />
                    <SubmitButton tone="ghost" size="sm" pendingText="Hiding…" doneText="Hidden">
                      <EyeOff size={15} aria-hidden="true" /> Hide
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
