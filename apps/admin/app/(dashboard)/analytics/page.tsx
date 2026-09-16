import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { bucketByDay, trendDelta, topCounts, summarizeByStatus, estimateMrr, countByTier } from "@talentsouq/shared";
import { BreakdownBar, DeltaPill, EmptyState, KpiCard, PageHeader, Panel, StatRow } from "@/components/ui";
import { AreaChart, Columns, Funnel, CHART } from "@/components/charts";
import { RangeTabs } from "@/components/RangeTabs";
import { fmtMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/requireAdmin";

const ALLOWED = [7, 14, 30, 90];
const windowStartISO = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const pct = (part: number, total: number) => (total <= 0 ? 0 : Math.round((part / total) * 100));
const labelStatus = (s: string) => s.replaceAll("_", " ");

/** Sum the most recent `range` buckets, and the `range` before that. */
function splitPeriods(buckets: { count: number }[], range: number) {
  const current = buckets.slice(-range).reduce((a, b) => a + b.count, 0);
  const previous = buckets.slice(-range * 2, -range).reduce((a, b) => a + b.count, 0);
  return { current, previous };
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const range = ALLOWED.includes(Number(sp.range)) ? Number(sp.range) : 30;
  const db = supabaseAdmin();
  const windowStart = windowStartISO(range * 2);

  const [{ data: uTs }, { data: jTs }, { data: aTs }, { data: aMeta }, { data: jMeta }, { data: subsRaw }] = await Promise.all([
    db.from("profiles").select("created_at, role").gte("created_at", windowStart),
    db.from("jobs").select("created_at").gte("created_at", windowStart),
    db.from("applications").select("created_at, status").gte("created_at", windowStart),
    db.from("applications").select("status"),
    db.from("jobs").select("category, location_text, employer_id, employer_profiles(company_name)").eq("status", "active"),
    db.from("subscriptions").select("status, plan, billing_cycle"),
  ]);

  type U = { created_at: string; role: string };
  type A = { created_at: string; status: string | null };
  const usersRows = (uTs ?? []) as U[];
  const jobsRows = (jTs ?? []) as { created_at: string }[];
  const appsRows = (aTs ?? []) as A[];

  const usersDaily = bucketByDay(usersRows, range * 2);
  const seekersDaily = bucketByDay(usersRows.filter((u) => u.role === "job_seeker"), range * 2);
  const employersDaily = bucketByDay(usersRows.filter((u) => u.role === "employer"), range * 2);
  const jobsDaily = bucketByDay(jobsRows, range * 2);
  const appsDaily = bucketByDay(appsRows, range * 2);

  // Trim to the visible range for charts.
  const view = <T,>(arr: T[]) => arr.slice(-range);
  const labels = view(usersDaily).map((b) => shortDate(b.date));

  const uP = splitPeriods(usersDaily, range);
  const jP = splitPeriods(jobsDaily, range);
  const aP = splitPeriods(appsDaily, range);

  // Hires in the visible range.
  const appsRange = view(appsDaily);
  const hiresRange = appsRows.filter((a) => a.status === "hired").length; // status now, approximation
  const appsInRange = appsRange.reduce((a, b) => a + b.count, 0);

  // Applications by weekday (visible range).
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const byDow = Array(7).fill(0) as number[];
  for (const b of view(appsDaily)) byDow[new Date(b.date).getUTCDay()] += b.count;
  const dowItems = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ label: DOW[d]!, value: byDow[d]! }));

  // Funnel + subscriptions.
  const appByStatus = summarizeByStatus((aMeta ?? []) as { status: string | null }[], "status");
  const funnelSteps = ["submitted", "under_review", "shortlisted", "hired"].map((s) => ({ label: s, value: appByStatus[s] ?? 0 }));
  const subs = (subsRaw ?? []) as { status: string | null; plan: string | null; billing_cycle: string | null }[];
  const tiers = countByTier(subs);
  const paidCount = tiers.total;
  // Per-tier, for the same reason as the overview: Basic and Premium are not
  // the same price, so one figure applied to both is wrong for every account
  // on the other tier.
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

  // Top lists (active jobs).
  type JobMeta = { category: string | null; location_text: string | null; employer_id: string; employer_profiles: { company_name: string | null } | null };
  const jobMetaRows = (jMeta ?? []) as unknown as JobMeta[];
  const topCategories = topCounts(jobMetaRows, "category", 8);
  const topLocations = topCounts(jobMetaRows.map((j) => ({ loc: j.location_text })), "loc", 8, "Unspecified");
  const empCounts = new Map<string, { name: string; count: number }>();
  for (const j of jobMetaRows) {
    const cur = empCounts.get(j.employer_id) ?? { name: j.employer_profiles?.company_name ?? "Unnamed company", count: 0 };
    cur.count += 1;
    empCounts.set(j.employer_id, cur);
  }
  const topEmployers = [...empCounts.values()].sort((a, b) => b.count - a.count).slice(0, 8);

  const maxCat = Math.max(...topCategories.map((c) => c.count), 1);
  const maxLoc = Math.max(...topLocations.map((c) => c.count), 1);
  const maxEmp = Math.max(...topEmployers.map((c) => c.count), 1);
  const appsPerJob = jobMetaRows.length > 0 ? (((aMeta ?? []).length) / jobMetaRows.length).toFixed(1) : "0";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Deep dive"
        title="Analytics"
        description="Growth, engagement, conversion, and revenue trends across the marketplace."
        actions={<RangeTabs range={range} />}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label={`New users · ${range}d`} value={uP.current.toLocaleString()} delta={trendDelta(uP.current, uP.previous)} spark={view(usersDaily).map((b) => b.count)} sparkColor={CHART.indigo} sub={`vs ${uP.previous} prior ${range}d`} />
        <KpiCard label={`Jobs posted · ${range}d`} value={jP.current.toLocaleString()} delta={trendDelta(jP.current, jP.previous)} spark={view(jobsDaily).map((b) => b.count)} sparkColor={CHART.emerald} sub={`vs ${jP.previous} prior ${range}d`} />
        <KpiCard label={`Applications · ${range}d`} value={aP.current.toLocaleString()} delta={trendDelta(aP.current, aP.previous)} spark={view(appsDaily).map((b) => b.count)} sparkColor={CHART.violet} sub={`vs ${aP.previous} prior ${range}d`} />
        <KpiCard label="Est. MRR" value={fmtMoney(mrr)} sub={`${tiers.basic} Basic · ${tiers.premium} Premium`} accent />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Apps / active job" value={appsPerJob} sub="engagement ratio" />
        <KpiCard label="Hire rate" value={`${pct(hiresRange, (aMeta ?? []).length)}%`} sub={`${hiresRange} hires all-time`} />
        <KpiCard label="Avg apps / day" value={(appsInRange / range).toFixed(1)} sub={`over ${range} days`} />
        <KpiCard label="Paid conversion" value={`${pct(paidCount, Math.max(1, [...empCounts.keys()].length || paidCount))}%`} sub="of active employers" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="User growth" eyebrow={`Seekers vs employers · ${range}d`} actions={<DeltaPill trend={trendDelta(uP.current, uP.previous)} />}>
          <div className="mb-1 text-xs font-semibold text-muted">Seekers</div>
          <AreaChart data={view(seekersDaily).map((b) => b.count)} labels={labels} color={CHART.emerald} height={150} />
          <div className="mt-3 mb-1 text-xs font-semibold text-muted">Employers</div>
          <AreaChart data={view(employersDaily).map((b) => b.count)} labels={labels} color={CHART.indigo} height={150} />
        </Panel>
        <Panel title="Applications" eyebrow={`Daily · ${range}d`} actions={<DeltaPill trend={trendDelta(aP.current, aP.previous)} />}>
          <AreaChart data={view(appsDaily).map((b) => b.count)} labels={labels} color={CHART.violet} height={180} />
          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold text-muted">By weekday</div>
            <Columns items={dowItems} color={CHART.violet} />
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Jobs posted" eyebrow={`Daily · ${range}d`} actions={<DeltaPill trend={trendDelta(jP.current, jP.previous)} />}>
          <AreaChart data={view(jobsDaily).map((b) => b.count)} labels={labels} color={CHART.emerald} height={200} />
        </Panel>
        <Panel title="Hiring funnel" eyebrow="All applications">
          <Funnel steps={funnelSteps} color={CHART.indigo} />
          <div className="mt-4 border-t border-line pt-3">
            <StatRow label="Conversion to hire" value={`${pct(appByStatus.hired ?? 0, appByStatus.submitted ?? 0)}%`} tone="info" />
          </div>
        </Panel>
      </div>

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
            <BreakdownBar key={e.name} label={e.name} value={e.count} max={maxEmp} color={CHART.violet} />
          ))}
        </Panel>
      </div>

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
                  <span className="block h-full rounded-full bg-violet" style={{ width: `${Math.min(100, pct(value, maxApps))}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
