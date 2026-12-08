import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  estimateMrr,
  countByTier,
  summarizeByStatus,
  bucketByDay,
  trendDelta,
  topCounts,
  sumBuckets,
} from "@talentsouq/shared";
import {
  BreakdownBar,
  DeltaPill,
  EmptyState,
  KpiCard,
  PageHeader,
  Panel,
  StatRow,
} from "@/components/ui";
import { AreaChart, Donut, Funnel, CHART } from "@/components/charts";
import { fmtMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/requireAdmin";
import { setJobHidden } from "./jobs/actions";
import { setUserStatus } from "./users/actions";
import { setGenderPreferenceEnabled } from "./settings/actions";
import { DEFAULT_MATCH_WEIGHTS, Phase2Settings, type Phase2Values } from "./settings/Phase2Settings";
import { JOB_MATCH_SETTING_KEYS, JobMatchEmails, jobMatchSettingsFrom, type JobMatchEmailWeek } from "./settings/JobMatchEmails";
import Link from "next/link";
import { RunningCosts } from "@/components/RunningCosts";

async function count(
  table: string,
  build?: (q: ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) => ReturnType<ReturnType<typeof supabaseAdmin>["from"]>,
) {
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from(table as "profiles").select("*", { count: "exact", head: true });
  if (build) q = build(q);
  const { count: c } = await q;
  return c ?? 0;
}

const daysAgoISO = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
const pct = (part: number, total: number) => (total <= 0 ? 0 : Math.round((part / total) * 100));
const labelStatus = (s: string) => s.replaceAll("_", " ");
const last7 = (b: { count: number }[]) => b.slice(-7).reduce((a, x) => a + x.count, 0);
const prev7 = (b: { count: number }[]) => b.slice(-14, -7).reduce((a, x) => a + x.count, 0);
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export default async function Overview() {
  await requireAdmin();
  const db = supabaseAdmin();
  const monthAgo = daysAgoISO(30);

  const [users, seekers, employers, admins, suspendedUsers, jobsTotal, jobsActive, jobsPaused, jobsClosed, jobsHidden, jobsFeatured, apps] =
    await Promise.all([
      count("profiles"),
      count("profiles", (q) => q.eq("role", "job_seeker")),
      count("profiles", (q) => q.eq("role", "employer")),
      count("profiles", (q) => q.eq("role", "admin")),
      count("profiles", (q) => q.eq("status", "suspended")),
      count("jobs"),
      count("jobs", (q) => q.eq("status", "active").eq("hidden_by_admin", false)),
      count("jobs", (q) => q.eq("status", "paused")),
      count("jobs", (q) => q.eq("status", "closed")),
      count("jobs", (q) => q.eq("hidden_by_admin", true)),
      count("jobs", (q) => q.eq("is_featured", true)),
      count("applications"),
    ]);

  // 30-day time series (created_at within window) for trend charts + deltas.
  const [{ data: uTs }, { data: jTs }, { data: aTs }] = await Promise.all([
    db.from("profiles").select("created_at").gte("created_at", monthAgo),
    db.from("jobs").select("created_at").gte("created_at", monthAgo),
    db.from("applications").select("created_at").gte("created_at", monthAgo),
  ]);
  const usersDaily = bucketByDay((uTs ?? []) as { created_at: string }[], 30);
  const jobsDaily = bucketByDay((jTs ?? []) as { created_at: string }[], 30);
  const appsDaily = bucketByDay((aTs ?? []) as { created_at: string }[], 30);
  const labels = usersDaily.map((b) => shortDate(b.date));

  const usersDelta = trendDelta(last7(usersDaily), prev7(usersDaily));
  const jobsDelta = trendDelta(last7(jobsDaily), prev7(jobsDaily));
  const appsDelta = trendDelta(last7(appsDaily), prev7(appsDaily));

  // Subscriptions / revenue.
  const { data: subsRaw } = await db.from("subscriptions").select("status, plan, billing_cycle, cancel_at_period_end");
  type SubRow = {
    status: string | null; plan: string | null;
    billing_cycle: string | null; cancel_at_period_end: boolean | null;
  };
  const subs = (subsRaw ?? []) as SubRow[];
  const subByStatus = summarizeByStatus(subs, "status");
  const tiers = countByTier(subs);
  const paidCount = tiers.total;
  const canceling = subs.filter((s) => s.cancel_at_period_end).length;
  // Per-tier prices: Basic and Premium are sold at different amounts, so one
  // price applied to both would report a figure that is wrong for every account
  // on the other tier. Falls back to the Basic figures for Premium only if the
  // Premium vars are unset.
  const basicPrices = {
    monthly: Number(process.env.ADMIN_BASIC_MONTHLY_PRICE ?? process.env.ADMIN_PRO_MONTHLY_PRICE ?? 150),
    yearly: Number(process.env.ADMIN_BASIC_YEARLY_PRICE ?? process.env.ADMIN_PRO_YEARLY_PRICE ?? 1440),
  };
  const prices = {
    basic: basicPrices,
    premium: {
      monthly: Number(process.env.ADMIN_PREMIUM_MONTHLY_PRICE ?? basicPrices.monthly),
      yearly: Number(process.env.ADMIN_PREMIUM_YEARLY_PRICE ?? basicPrices.yearly),
    },
  };
  const mrr = estimateMrr(subs, prices);
  const arr = mrr * 12;
  const freeEmployers = Math.max(employers - paidCount, 0);

  // Applications funnel.
  const { data: appRowsRaw } = await db.from("applications").select("status");
  const appByStatus = summarizeByStatus((appRowsRaw ?? []) as { status: string | null }[], "status");
  const funnelSteps = ["submitted", "under_review", "shortlisted", "hired"].map((s) => ({ label: s, value: appByStatus[s] ?? 0 }));
  const hires = appByStatus.hired ?? 0;

  // Top categories & locations & employers.
  const { data: jobMeta } = await db.from("jobs").select("category, location_text, employer_id, employer_profiles(company_name)").eq("status", "active");
  type JobMeta = { category: string | null; location_text: string | null; employer_id: string; employer_profiles: { company_name: string | null } | null };
  const jobMetaRows = (jobMeta ?? []) as unknown as JobMeta[];
  const topCategories = topCounts(jobMetaRows, "category", 6);
  const topLocations = topCounts(jobMetaRows.map((j) => ({ loc: j.location_text })), "loc", 6, "Unspecified");
  const employerNames = new Map<string, string>();
  for (const j of jobMetaRows) employerNames.set(j.employer_id, j.employer_profiles?.company_name ?? "Unnamed company");
  const employerCounts = new Map<string, number>();
  for (const j of jobMetaRows) employerCounts.set(j.employer_id, (employerCounts.get(j.employer_id) ?? 0) + 1);
  const topEmployers = [...employerCounts.entries()]
    .map(([id, c]) => ({ id, name: employerNames.get(id) ?? "Unnamed", count: c }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Moderation queue + recent activity + platform settings.
  const [{ data: hiddenJobs }, { data: suspendedList }, { data: liveJobs }, { data: genderSetting }, { data: phase2Rows }, { data: jobMatchRows }, { data: jobMatchWeeks }] = await Promise.all([
    db.from("jobs").select("id, title, moderation_reason, created_at").eq("hidden_by_admin", true).order("created_at", { ascending: false }).limit(5),
    db.from("profiles").select("id, full_name, email, role, created_at").eq("status", "suspended").order("created_at", { ascending: false }).limit(5),
    db.from("jobs").select("id, title, category, location_text, created_at").eq("status", "active").eq("hidden_by_admin", false).order("created_at", { ascending: false }).limit(5),
    db.from("app_settings").select("value").eq("key", "gender_preference_enabled").maybeSingle(),
    db.from("app_settings").select("key, value").in("key", ["cv_match_enabled", "quick_hire_enabled", "quick_hire_paid_only", "match_weights"]),
    db.from("app_settings").select("key, value").in("key", [...JOB_MATCH_SETTING_KEYS]),
    // Service role only; null until the v3 migration is applied.
    db.rpc("job_match_email_stats", { p_weeks: 8 }),
  ]);
  const jobMatchSettings = jobMatchSettingsFrom(
    Object.fromEntries(((jobMatchRows ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value])),
  );
  const genderPreferenceEnabled = genderSetting?.value === true;
  const phase2Map = Object.fromEntries(((phase2Rows ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value]));
  const phase2: Phase2Values = {
    cvMatch: phase2Map.cv_match_enabled === true,
    quickHire: phase2Map.quick_hire_enabled === true,
    quickHirePaidOnly: phase2Map.quick_hire_paid_only === true,
    weights: { ...DEFAULT_MATCH_WEIGHTS, ...((phase2Map.match_weights as Partial<Phase2Values["weights"]> | undefined) ?? {}) },
  };
  type HiddenJob = { id: string; title: string; moderation_reason: string | null; created_at: string };
  type SuspendedUser = { id: string; full_name: string | null; email: string; role: string; created_at: string };
  type LiveJob = { id: string; title: string; category: string | null; location_text: string | null; created_at: string };
  const hidden = (hiddenJobs ?? []) as HiddenJob[];
  const suspended = (suspendedList ?? []) as SuspendedUser[];
  const live = (liveJobs ?? []) as LiveJob[];

  const maxRole = Math.max(seekers, employers, 1);
  const maxCat = Math.max(...topCategories.map((c) => c.count), 1);
  const maxLoc = Math.max(...topLocations.map((c) => c.count), 1);
  const maxEmp = Math.max(...topEmployers.map((c) => c.count), 1);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live admin overview"
        title="Overview"
        description="Marketplace health, growth trends, subscription signals, moderation queues, and the newest activity — all in one place."
        actions={
          <>
            <a href="/analytics" className="btn-secondary">Open analytics</a>
            <Link href="/jobs?hidden=true" className="btn-secondary">Review hidden</Link>
            <a href="/broadcasts" className="btn-primary">New broadcast</a>
          </>
        }
      />

      {/* Headline KPIs with weekly trend + sparkline */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total users" value={users.toLocaleString()} sub={`+${last7(usersDaily)} this week`} delta={usersDelta} spark={usersDaily.map((b) => b.count)} sparkColor={CHART.indigo} meta={`${seekers} seekers · ${employers} employers · ${admins} admins`} />
        <KpiCard label="Open jobs" value={jobsActive.toLocaleString()} sub={`+${last7(jobsDaily)} new this week`} delta={jobsDelta} spark={jobsDaily.map((b) => b.count)} sparkColor={CHART.emerald} meta={`${jobsFeatured} featured · ${jobsHidden} hidden · ${jobsTotal} total`} tone={jobsHidden > 0 ? "ochre" : "default"} />
        <KpiCard label="Applications" value={apps.toLocaleString()} sub={`+${last7(appsDaily)} this week`} delta={appsDelta} spark={appsDaily.map((b) => b.count)} sparkColor={CHART.violet} meta={`${appByStatus.submitted ?? 0} submitted · ${appByStatus.under_review ?? 0} under review`} />
        <KpiCard label="Est. MRR" value={fmtMoney(mrr)} sub={`${fmtMoney(arr)} ARR · estimate`} meta={`${tiers.basic} Basic · ${tiers.premium} Premium · ${freeEmployers} free`} accent />
      </div>

      {/* Secondary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Paid conversion" value={`${pct(paidCount, employers)}%`} sub={`${paidCount} of ${employers} employers`} />
        <KpiCard label="Successful hires" value={hires.toLocaleString()} sub={`${pct(hires, apps)}% of applications`} />
        <KpiCard label="Moderation queue" value={jobsHidden.toLocaleString()} sub="jobs hidden by admin" tone={jobsHidden > 0 ? "ochre" : "default"} />
        <KpiCard label="Suspended" value={suspendedUsers.toLocaleString()} sub="accounts on hold" tone={suspendedUsers > 0 ? "danger" : "default"} />
      </div>

      <RunningCosts />

      {/* Platform settings */}
      <Panel title="Platform settings" eyebrow="Configuration">
        <form action={setGenderPreferenceEnabled} className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="font-semibold text-ink">Gender preference on jobs</div>
            <p className="text-sm text-muted">
              When visible, employers can set a gender preference on postings and seekers can filter by it. Hidden by default.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="radio" name="enabled" value="false" defaultChecked={!genderPreferenceEnabled} className="accent-indigo" />
              Hidden
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="radio" name="enabled" value="true" defaultChecked={genderPreferenceEnabled} className="accent-indigo" />
              Visible
            </label>
            <button className="btn-primary" type="submit">Save</button>
          </div>
        </form>
        <Phase2Settings values={phase2} />
      </Panel>

      <JobMatchEmails weeks={(jobMatchWeeks ?? []) as JobMatchEmailWeek[]} settings={jobMatchSettings} />

      {/* Growth trends */}
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="New users" eyebrow="Last 30 days" actions={<DeltaPill trend={usersDelta} suffix="wk" />}>
          <div className="mb-2 text-2xl font-semibold">{sumBuckets(usersDaily)}</div>
          <AreaChart data={usersDaily.map((b) => b.count)} labels={labels} color={CHART.indigo} />
        </Panel>
        <Panel title="Jobs posted" eyebrow="Last 30 days" actions={<DeltaPill trend={jobsDelta} suffix="wk" />}>
          <div className="mb-2 text-2xl font-semibold">{sumBuckets(jobsDaily)}</div>
          <AreaChart data={jobsDaily.map((b) => b.count)} labels={labels} color={CHART.emerald} />
        </Panel>
        <Panel title="Applications" eyebrow="Last 30 days" actions={<DeltaPill trend={appsDelta} suffix="wk" />}>
          <div className="mb-2 text-2xl font-semibold">{sumBuckets(appsDaily)}</div>
          <AreaChart data={appsDaily.map((b) => b.count)} labels={labels} color={CHART.violet} />
        </Panel>
      </div>

      {/* Funnel + revenue + role mix */}
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Hiring funnel" eyebrow="All applications">
          <Funnel steps={funnelSteps} color={CHART.indigo} />
        </Panel>
        <Panel title="Subscriptions" eyebrow="Revenue mix">
          <Donut
            centerLabel={`${paidCount}`}
            centerSub="Paid"
            segments={[
              { label: "Active", value: subByStatus.active ?? 0, color: CHART.emerald },
              { label: "Trialing", value: subByStatus.trialing ?? 0, color: CHART.ochre },
              { label: "Past due", value: subByStatus.past_due ?? 0, color: CHART.rose },
              { label: "Free", value: freeEmployers, color: CHART.muted },
            ]}
          />
          <div className="mt-3 border-t border-line pt-3">
            <StatRow label="Canceling at period end" value={canceling} tone={canceling > 0 ? "warn" : "mut"} />
          </div>
        </Panel>
        <Panel title="Users" eyebrow="Role mix">
          <BreakdownBar label="Job seekers" value={seekers} max={maxRole} color={CHART.emerald} sub={`${pct(seekers, users)}% of users`} />
          <BreakdownBar label="Employers" value={employers} max={maxRole} color={CHART.indigo} sub={`${pct(employers, users)}% of users`} />
          <StatRow label="Suspended accounts" value={suspendedUsers} tone={suspendedUsers > 0 ? "danger" : "ok"} />
          <StatRow label="Active jobs / paused / closed" value={`${jobsActive} / ${jobsPaused} / ${jobsClosed}`} tone="info" />
        </Panel>
      </div>

      {/* Top lists */}
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Top categories" eyebrow="Active jobs">
          {topCategories.length === 0 ? <EmptyState title="No active jobs" /> : topCategories.map((c) => (
            <BreakdownBar key={c.label} label={c.label} value={c.count} max={maxCat} color={CHART.teal} />
          ))}
        </Panel>
        <Panel title="Top locations" eyebrow="Active jobs">
          {topLocations.length === 0 ? <EmptyState title="No active jobs" /> : topLocations.map((c) => (
            <BreakdownBar key={c.label} label={c.label} value={c.count} max={maxLoc} color={CHART.sky} />
          ))}
        </Panel>
        <Panel title="Top employers" eyebrow="By active listings">
          {topEmployers.length === 0 ? <EmptyState title="No active jobs" /> : topEmployers.map((e) => (
            <BreakdownBar key={e.id} label={e.name} value={e.count} max={maxEmp} color={CHART.violet} />
          ))}
        </Panel>
      </div>

      {/* Moderation — act directly from here */}
      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Hidden jobs" eyebrow="Unhide directly" actions={<Link href="/jobs?hidden=true" className="text-xs font-bold text-indigo">All</Link>}>
          {hidden.length === 0 ? <EmptyState title="Nothing hidden" /> : (
            <ul className="space-y-3">
              {hidden.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{j.title}</div>
                    <div className="truncate text-xs text-muted">{j.moderation_reason ?? "No reason given"}</div>
                  </div>
                  <form action={setJobHidden}>
                    <input type="hidden" name="id" value={j.id} />
                    <input type="hidden" name="hidden" value="false" />
                    <button className="btn-secondary !min-h-8 !px-3 !py-1 text-xs" type="submit">Unhide</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Suspended users" eyebrow="Reactivate directly" actions={<a href="/users?status=suspended" className="text-xs font-bold text-indigo">All</a>}>
          {suspended.length === 0 ? <EmptyState title="No suspended users" /> : (
            <ul className="space-y-3">
              {suspended.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{u.full_name ?? "Unnamed user"}</div>
                    <div className="truncate text-xs text-muted">{u.email} · {labelStatus(u.role)}</div>
                  </div>
                  <form action={setUserStatus}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="status" value="active" />
                    <button className="btn-secondary !min-h-8 !px-3 !py-1 text-xs" type="submit">Reactivate</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Newest live jobs" eyebrow="Hide if needed" actions={<Link href="/jobs" className="text-xs font-bold text-indigo">All</Link>}>
          {live.length === 0 ? <EmptyState title="No active jobs" /> : (
            <ul className="space-y-3">
              {live.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{j.title}</div>
                    <div className="truncate text-xs text-muted">{j.category ?? "Uncategorized"}{j.location_text ? ` · ${j.location_text}` : ""}</div>
                  </div>
                  <form action={setJobHidden}>
                    <input type="hidden" name="id" value={j.id} />
                    <input type="hidden" name="hidden" value="true" />
                    <input type="hidden" name="reason" value="Hidden from overview" />
                    <button className="btn-danger" type="submit">Hide</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Applications by status (kept, restyled) */}
      <Panel title="Applications by status" eyebrow="Pipeline">
        <div className="grid gap-3 md:grid-cols-5">
          {["submitted", "under_review", "shortlisted", "rejected", "hired"].map((s) => {
            const value = appByStatus[s] ?? 0;
            const maxApps = Math.max(...["submitted", "under_review", "shortlisted", "rejected", "hired"].map((k) => appByStatus[k] ?? 0), 1);
            return (
              <div key={s} className="rounded-lg border border-line bg-paper/40 p-3">
                <div className="text-2xl font-semibold">{value}</div>
                <div className="mt-1 text-xs font-medium capitalize text-muted">{labelStatus(s)}</div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                  <span className="block h-full rounded-full bg-indigo" style={{ width: `${Math.min(100, pct(value, maxApps))}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
