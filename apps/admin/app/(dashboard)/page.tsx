import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { estimateMrr, summarizeByStatus } from "@karehan/shared";
import { KpiCard, BreakdownBar } from "@/components/ui";
import { fmtMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/requireAdmin";

async function count(table: string, build?: (q: ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) => ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) {
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from(table as "profiles").select("*", { count: "exact", head: true });
  if (build) q = build(q);
  const { count: c } = await q;
  return c ?? 0;
}

function weekAgoISO() {
  return new Date(Date.now() - 7 * 864e5).toISOString();
}

export default async function Overview() {
  await requireAdmin();
  const db = supabaseAdmin();
  const weekAgo = weekAgoISO();

  const [users, seekers, employers, newUsers, jobsActive, jobsFeatured, apps] = await Promise.all([
    count("profiles"),
    count("profiles", (q) => q.eq("role", "job_seeker")),
    count("profiles", (q) => q.eq("role", "employer")),
    count("profiles", (q) => q.gte("created_at", weekAgo)),
    count("jobs", (q) => q.eq("status", "active").eq("hidden_by_admin", false)),
    count("jobs", (q) => q.eq("is_featured", true)),
    count("applications"),
  ]);

  const { data: subsRaw } = await db.from("subscriptions").select("status, billing_cycle");
  type SubRow = { status: string | null; billing_cycle: string | null };
  const subs = (subsRaw ?? []) as SubRow[];
  const subByStatus = summarizeByStatus(subs, "status");
  const proCount = (subByStatus.active ?? 0) + (subByStatus.trialing ?? 0);
  const prices = { monthly: Number(process.env.ADMIN_PRO_MONTHLY_PRICE ?? 150), yearly: Number(process.env.ADMIN_PRO_YEARLY_PRICE ?? 1440) };
  const mrr = estimateMrr(subs, prices);

  const { data: appRowsRaw } = await db.from("applications").select("status");
  type AppRow = { status: string | null };
  const appRows = (appRowsRaw ?? []) as AppRow[];
  const appByStatus = summarizeByStatus(appRows, "status");

  const maxRole = Math.max(seekers, employers, 1);
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Overview</h1>
      <div className="grid grid-cols-4 gap-3">
        <KpiCard label="Users" value={String(users)} sub={`+${newUsers} this week`} />
        <KpiCard label="Active jobs" value={String(jobsActive)} sub={`${jobsFeatured} featured`} />
        <KpiCard label="Applications" value={String(apps)} />
        <KpiCard label="Est. MRR" value={fmtMoney(mrr)} sub={`${proCount} Pro · est.`} accent />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-surface border border-line rounded-2xl p-4">
          <h3 className="font-bold mb-3">Users</h3>
          <BreakdownBar label="Job seekers" value={seekers} max={maxRole} color="#1F6F5C" />
          <BreakdownBar label="Employers" value={employers} max={maxRole} color="#2B3A67" />
        </div>
        <div className="bg-surface border border-line rounded-2xl p-4">
          <h3 className="font-bold mb-3">Subscriptions</h3>
          <BreakdownBar label="Active" value={subByStatus.active ?? 0} max={proCount || 1} color="#2B3A67" />
          <BreakdownBar label="Trialing" value={subByStatus.trialing ?? 0} max={proCount || 1} color="#BC8118" />
          <BreakdownBar label="Past due" value={subByStatus.past_due ?? 0} max={proCount || 1} color="#B23B3B" />
        </div>
      </div>
      <div className="bg-surface border border-line rounded-2xl p-4">
        <h3 className="font-bold mb-3">Applications by status</h3>
        <div className="grid grid-cols-5 gap-3 text-center">
          {["submitted", "under_review", "shortlisted", "rejected", "hired"].map((s) => (
            <div key={s}><div className="text-xl font-semibold">{appByStatus[s] ?? 0}</div><div className="text-[11px] text-muted">{s.replace("_", " ")}</div></div>
          ))}
        </div>
      </div>
    </div>
  );
}
