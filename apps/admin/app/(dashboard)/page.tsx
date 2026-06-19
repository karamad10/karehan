import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { estimateMrr, summarizeByStatus } from "@talentsouq/shared";
import { BreakdownBar, EmptyState, KpiCard, PageHeader, Panel, Pill, ProgressRing, StatRow } from "@/components/ui";
import { fmtDate, fmtMoney } from "@/lib/format";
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

function daysAgoISO(days: number) {
  return new Date(Date.now() - days * 864e5).toISOString();
}

function pct(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function labelStatus(status: string) {
  return status.replaceAll("_", " ");
}

export default async function Overview() {
  await requireAdmin();
  const db = supabaseAdmin();
  const weekAgo = weekAgoISO();
  const monthAgo = daysAgoISO(30);

  const [
    users,
    seekers,
    employers,
    admins,
    suspendedUsers,
    newUsers,
    newUsers30,
    jobsTotal,
    jobsActive,
    jobsPaused,
    jobsClosed,
    jobsHidden,
    jobsFeatured,
    newJobs,
    apps,
    appsNew,
  ] = await Promise.all([
    count("profiles"),
    count("profiles", (q) => q.eq("role", "job_seeker")),
    count("profiles", (q) => q.eq("role", "employer")),
    count("profiles", (q) => q.eq("role", "admin")),
    count("profiles", (q) => q.eq("status", "suspended")),
    count("profiles", (q) => q.gte("created_at", weekAgo)),
    count("profiles", (q) => q.gte("created_at", monthAgo)),
    count("jobs"),
    count("jobs", (q) => q.eq("status", "active").eq("hidden_by_admin", false)),
    count("jobs", (q) => q.eq("status", "paused")),
    count("jobs", (q) => q.eq("status", "closed")),
    count("jobs", (q) => q.eq("hidden_by_admin", true)),
    count("jobs", (q) => q.eq("is_featured", true)),
    count("jobs", (q) => q.gte("created_at", weekAgo)),
    count("applications"),
    count("applications", (q) => q.gte("created_at", weekAgo)),
  ]);

  const { data: subsRaw } = await db.from("subscriptions").select("status, billing_cycle, cancel_at_period_end");
  type SubRow = { status: string | null; billing_cycle: string | null; cancel_at_period_end: boolean | null };
  const subs = (subsRaw ?? []) as SubRow[];
  const subByStatus = summarizeByStatus(subs, "status");
  const proCount = (subByStatus.active ?? 0) + (subByStatus.trialing ?? 0);
  const canceling = subs.filter((s) => s.cancel_at_period_end).length;
  const prices = { monthly: Number(process.env.ADMIN_PRO_MONTHLY_PRICE ?? 150), yearly: Number(process.env.ADMIN_PRO_YEARLY_PRICE ?? 1440) };
  const mrr = estimateMrr(subs, prices);
  const arr = mrr * 12;

  const { data: appRowsRaw } = await db.from("applications").select("status");
  type AppRow = { status: string | null };
  const appRows = (appRowsRaw ?? []) as AppRow[];
  const appByStatus = summarizeByStatus(appRows, "status");

  const { data: recentUsersRaw } = await db
    .from("profiles")
    .select("id, full_name, email, role, status, created_at")
    .order("created_at", { ascending: false })
    .limit(6);
  type RecentUser = { id: string; full_name: string | null; email: string; role: string; status: string; created_at: string };
  const recentUsers = (recentUsersRaw ?? []) as RecentUser[];

  const { data: recentJobsRaw } = await db
    .from("jobs")
    .select("id, title, status, is_featured, hidden_by_admin, category, location_text, created_at")
    .order("created_at", { ascending: false })
    .limit(6);
  type RecentJob = {
    id: string;
    title: string;
    status: string;
    is_featured: boolean;
    hidden_by_admin: boolean;
    category: string | null;
    location_text: string | null;
    created_at: string;
  };
  const recentJobs = (recentJobsRaw ?? []) as RecentJob[];

  const maxRole = Math.max(seekers, employers, 1);
  const maxJobs = Math.max(jobsActive, jobsPaused, jobsClosed, 1);
  const maxApps = Math.max(...["submitted", "under_review", "shortlisted", "rejected", "hired"].map((s) => appByStatus[s] ?? 0), 1);
  const freeEmployers = Math.max(employers - proCount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Live admin overview"
        title="Overview"
        description="Marketplace health, moderation queues, subscription signals, and the newest activity in one place."
        actions={
          <>
            <a href="/users" className="btn-secondary">Manage users</a>
            <a href="/jobs?hidden=true" className="btn-secondary">Review hidden jobs</a>
            <a href="/broadcasts" className="btn-primary">New broadcast</a>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total users"
          value={users.toLocaleString()}
          sub={`+${newUsers} this week · +${newUsers30} in 30 days`}
          meta={`${seekers} seekers · ${employers} employers · ${admins} admins`}
        />
        <KpiCard
          label="Open jobs"
          value={jobsActive.toLocaleString()}
          sub={`${jobsFeatured} featured · ${newJobs} new this week`}
          meta={`${jobsHidden} hidden by admin · ${jobsTotal} total`}
          tone={jobsHidden > 0 ? "ochre" : "default"}
        />
        <KpiCard
          label="Applications"
          value={apps.toLocaleString()}
          sub={`+${appsNew} this week`}
          meta={`${appByStatus.submitted ?? 0} submitted · ${appByStatus.under_review ?? 0} under review`}
        />
        <KpiCard label="Est. MRR" value={fmtMoney(mrr)} sub={`${fmtMoney(arr)} ARR · estimate`} meta={`${proCount} Pro · ${freeEmployers} free employers`} accent />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Users" eyebrow="Role mix">
            <BreakdownBar label="Job seekers" value={seekers} max={maxRole} color="#1F6F5C" sub={`${pct(seekers, users)}% of all users`} />
            <BreakdownBar label="Employers" value={employers} max={maxRole} color="#2B3A67" sub={`${pct(employers, users)}% of all users`} />
            <StatRow label="Suspended accounts" value={suspendedUsers} tone={suspendedUsers > 0 ? "danger" : "ok"} />
          </Panel>

          <Panel title="Jobs" eyebrow="Inventory">
            <BreakdownBar label="Active" value={jobsActive} max={maxJobs} color="#1F6F5C" />
            <BreakdownBar label="Paused" value={jobsPaused} max={maxJobs} color="#BC8118" />
            <BreakdownBar label="Closed" value={jobsClosed} max={maxJobs} color="#94897A" />
            <StatRow label="Hidden by admin" value={jobsHidden} tone={jobsHidden > 0 ? "warn" : "ok"} />
          </Panel>
        </div>

        <Panel title="Revenue mix" eyebrow="Subscriptions">
          <div className="mb-4">
            <ProgressRing value={pct(proCount, employers)} label="Pro employers" />
          </div>
          <StatRow label="Active" value={subByStatus.active ?? 0} tone="ok" />
          <StatRow label="Trialing" value={subByStatus.trialing ?? 0} tone="warn" />
          <StatRow label="Past due" value={subByStatus.past_due ?? 0} tone={(subByStatus.past_due ?? 0) > 0 ? "danger" : "mut"} />
          <StatRow label="Canceling" value={canceling} tone={canceling > 0 ? "warn" : "mut"} />
          <StatRow label="Free employers" value={freeEmployers} tone="info" />
        </Panel>
      </div>

      <Panel title="Applications by status" eyebrow="Pipeline">
        <div className="grid gap-3 md:grid-cols-5">
          {["submitted", "under_review", "shortlisted", "rejected", "hired"].map((s) => {
            const value = appByStatus[s] ?? 0;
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

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Recent users" eyebrow="Newest accounts" actions={<a href="/users" className="text-xs font-bold text-indigo">View all</a>}>
          {recentUsers.length === 0 ? <EmptyState title="No users yet" /> : null}
          <div className="overflow-x-auto">
            <table className="admin-table min-w-[620px]">
              <thead>
                <tr><th>Name</th><th>Role</th><th>Status</th><th>Joined</th></tr>
              </thead>
              <tbody>
                {recentUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="font-semibold">{user.full_name ?? "Unnamed user"}</div>
                      <div className="text-xs text-muted">{user.email}</div>
                    </td>
                    <td className="capitalize">{labelStatus(user.role)}</td>
                    <td><Pill tone={user.status === "suspended" ? "danger" : "ok"}>{user.status}</Pill></td>
                    <td className="text-muted">{fmtDate(user.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Recent jobs" eyebrow="Newest listings" actions={<a href="/jobs" className="text-xs font-bold text-indigo">View all</a>}>
          {recentJobs.length === 0 ? <EmptyState title="No jobs yet" /> : null}
          <div className="overflow-x-auto">
            <table className="admin-table min-w-[680px]">
              <thead>
                <tr><th>Job</th><th>Status</th><th>Flags</th><th>Posted</th></tr>
              </thead>
              <tbody>
                {recentJobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <div className="font-semibold">{job.title}</div>
                      <div className="text-xs text-muted">{job.category ?? "Uncategorized"}{job.location_text ? ` · ${job.location_text}` : ""}</div>
                    </td>
                    <td><Pill tone={job.status === "active" ? "ok" : job.status === "paused" ? "warn" : "mut"}>{job.status}</Pill></td>
                    <td className="space-x-1">
                      {job.is_featured ? <Pill tone="warn">featured</Pill> : null}
                      {job.hidden_by_admin ? <Pill tone="danger">hidden</Pill> : null}
                      {!job.is_featured && !job.hidden_by_admin ? <span className="text-xs text-muted">None</span> : null}
                    </td>
                    <td className="text-muted">{fmtDate(job.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
