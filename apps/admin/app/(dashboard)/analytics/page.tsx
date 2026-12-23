import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { bucketByDay, trendDelta, topCounts, summarizeByStatus, estimateMrr, countByTier, tierSummary, PACKAGE_PLANS, PLAN_PRICING, type TierPrices } from "@talentsouq/shared";
import { Building2, CreditCard, FileText, Filter, MapPin, TrendingUp, Users, FolderTree, Briefcase } from "lucide-react";
import { BreakdownBar, DeltaPill, EmptyState, KpiCard, PageHeader, Panel, StatRow } from "@/components/ui";
import { AreaChart, Columns, Donut, Funnel, CHART } from "@/components/charts";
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
    db.from("subscriptions").select("status, plan, billing_cycle, cancel_at_period_end"),
  ]);
  const { count: employerCount } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "employer");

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
  const subs = (subsRaw ?? []) as { status: string | null; plan: string | null; billing_cycle: string | null; cancel_at_period_end: boolean | null }[];
  const subByStatus = summarizeByStatus(subs, "status");
  const canceling = subs.filter((x) => x.cancel_at_period_end).length;
  const tiers = countByTier(subs);
  const paidCount = tiers.total;
  // Per-tier, for the same reason as the overview: Basic and Premium are not
  // the same price, so one figure applied to both is wrong for every account
  // on the other tier.
  const basicPrices = {
    monthly: Number(process.env.ADMIN_BASIC_MONTHLY_PRICE ?? process.env.ADMIN_PRO_MONTHLY_PRICE ?? 150),
    yearly: Number(process.env.ADMIN_BASIC_YEARLY_PRICE ?? process.env.ADMIN_PRO_YEARLY_PRICE ?? 1440),
  };
  const packagePrices = Object.fromEntries(
    PACKAGE_PLANS.map((p) => [p, { monthly: PLAN_PRICING[p].monthly ?? 0, yearly: PLAN_PRICING[p].yearly ?? 0 }]),
  );
  const prices: TierPrices = {
    ...packagePrices,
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

  const freeEmployers = Math.max((employerCount ?? 0) - paidCount, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Grow"
        title="Insights"
        description={`How TalentSouq is growing: new people, jobs, applications and money over the last ${range} days, compared with the ${range} days before.`}
        actions={<RangeTabs range={range} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={Users} label="New people" value={uP.current.toLocaleString()} delta={uP.previous > 0 ? trendDelta(uP.current, uP.previous) : undefined} spark={view(usersDaily).map((b) => b.count)} sub={`${uP.previous} in the ${range} days before`} />
        <KpiCard icon={Briefcase} label="Jobs posted" value={jP.current.toLocaleString()} delta={jP.previous > 0 ? trendDelta(jP.current, jP.previous) : undefined} spark={view(jobsDaily).map((b) => b.count)} sparkColor={CHART.sage} sub={`${jP.previous} in the ${range} days before`} />
        <KpiCard icon={FileText} label="Applications" value={aP.current.toLocaleString()} delta={aP.previous > 0 ? trendDelta(aP.current, aP.previous) : undefined} spark={view(appsDaily).map((b) => b.count)} sparkColor={CHART.accent} sub={`${aP.previous} in the ${range} days before`} />
        <KpiCard icon={CreditCard} label="Monthly income (estimate)" value={fmtMoney(mrr)} sub={tierSummary(tiers)} accent />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Applications per live job" value={appsPerJob} sub="How much interest each job gets" />
        <KpiCard label="Hire rate" value={`${pct(hiresRange, (aMeta ?? []).length)}%`} sub={`${hiresRange} people hired so far`} />
        <KpiCard label="Applications a day" value={(appsInRange / range).toFixed(1)} sub={`Average over ${range} days`} />
        <KpiCard label="Employers who pay" value={`${pct(paidCount, Math.max(1, employerCount ?? 0))}%`} sub={`${paidCount} of ${employerCount ?? 0} employers`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="New people" icon={TrendingUp} description="Each day" actions={uP.previous > 0 ? <DeltaPill trend={trendDelta(uP.current, uP.previous)} suffix="" /> : undefined}>
          <div className="mb-1 text-sm text-muted">Job seekers</div>
          <AreaChart data={view(seekersDaily).map((b) => b.count)} labels={labels} color={CHART.primary} height={150} />
          <div className="mb-1 mt-4 text-sm text-muted">Employers</div>
          <AreaChart data={view(employersDaily).map((b) => b.count)} labels={labels} color={CHART.accent} height={150} />
        </Panel>
        <Panel title="Applications" icon={FileText} description="Each day" actions={aP.previous > 0 ? <DeltaPill trend={trendDelta(aP.current, aP.previous)} suffix="" /> : undefined}>
          <AreaChart data={view(appsDaily).map((b) => b.count)} labels={labels} color={CHART.accent} height={180} />
          <div className="mt-5">
            <div className="mb-2 text-sm text-muted">Busiest days of the week</div>
            <Columns items={dowItems} color={CHART.sage} />
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Jobs posted" icon={Briefcase} description="Each day" actions={jP.previous > 0 ? <DeltaPill trend={trendDelta(jP.current, jP.previous)} suffix="" /> : undefined}>
          <AreaChart data={view(jobsDaily).map((b) => b.count)} labels={labels} color={CHART.sage} height={200} />
        </Panel>
        <Panel title="From application to hire" icon={Filter} description="Every application ever, by how far it got">
          <Funnel steps={funnelSteps.map((f) => ({ ...f, label: labelStatus(f.label) }))} color={CHART.primary} />
          <div className="mt-4 border-t border-lineSoft pt-3">
            <StatRow label="Applications that ended in a hire" value={`${pct(appByStatus.hired ?? 0, appByStatus.submitted ?? 0)}%`} tone="info" />
            <StatRow label="Rejected" value={(appByStatus.rejected ?? 0).toLocaleString()} />
          </div>
        </Panel>
      </div>

      <section id="money" className="grid gap-5 xl:grid-cols-2">
        <Panel title="Employer plans" icon={CreditCard} description="Who pays, and who's on the free plan">
          <Donut
            centerLabel={`${paidCount}`}
            centerSub="paying"
            segments={[
              { label: "Paying", value: subByStatus.active ?? 0, color: CHART.primary },
              { label: "On a free trial", value: subByStatus.trialing ?? 0, color: CHART.accent },
              { label: "Payment failed", value: subByStatus.past_due ?? 0, color: CHART.danger },
              { label: "Free plan", value: freeEmployers, color: CHART.line },
            ]}
          />
          <div className="mt-3 border-t border-lineSoft pt-3">
            <StatRow label="Cancelling at the end of their period" value={canceling} tone={canceling > 0 ? "warn" : "mut"} />
          </div>
        </Panel>
        <Panel title="Top employers" icon={Building2} description="Most live jobs">
          {topEmployers.length === 0 ? <EmptyState title="No live jobs" /> : topEmployers.map((e) => (
            <BreakdownBar key={e.name} label={e.name} value={e.count} max={maxEmp} color={CHART.accent} />
          ))}
        </Panel>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Top categories" icon={FolderTree} description="Live jobs by category">
          {topCategories.length === 0 ? <EmptyState title="No live jobs" /> : topCategories.map((c) => (
            <BreakdownBar key={c.label} label={c.label} value={c.count} max={maxCat} color={CHART.primary} />
          ))}
        </Panel>
        <Panel title="Top places" icon={MapPin} description="Live jobs by location">
          {topLocations.length === 0 ? <EmptyState title="No live jobs" /> : topLocations.map((c) => (
            <BreakdownBar key={c.label} label={c.label} value={c.count} max={maxLoc} color={CHART.sage} />
          ))}
        </Panel>
      </div>
    </div>
  );
}
