import Link from "next/link";
import { requireEmployer } from "@/lib/requireEmployer";
import { supabaseServer } from "@/lib/supabaseServer";
import { KpiCard, PageHeader, Panel, Pill, EmptyState } from "@/components/ui";
import { AreaChart, CHART } from "@/components/charts";

export const dynamic = "force-dynamic";

type ApplicationRow = { id: string; status: string; created_at: string; jobs: { title: string } | null };

/** Counts of applications by status for this company's jobs, in one pass. */
function tally(rows: { status: string }[]) {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.status] = (out[r.status] ?? 0) + 1;
  return out;
}

/** Applications per day for the last `days` days, oldest first. */
function daily(rows: { created_at: string }[], days: number) {
  const buckets = new Map<string, number>();
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }
  for (const r of rows) {
    const key = r.created_at.slice(0, 10);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return { data: [...buckets.values()], labels: [...buckets.keys()] };
}

export default async function EmployerOverviewPage() {
  const { employerProfileId, companyName, memberRole, orgId } = await requireEmployer();
  const supabase = await supabaseServer();

  // `jobs` has a public read policy (it is a job board), so RLS alone would
  // over-return here. Every jobs/applications query is scoped explicitly to
  // this company's employer profile.
  const jobsQuery = employerProfileId
    ? supabase.from("jobs").select("id, status, created_at").eq("employer_id", employerProfileId)
    : null;
  const appsQuery = employerProfileId
    ? supabase
        .from("applications")
        .select("id, status, created_at, jobs!inner(title, employer_id)")
        .eq("jobs.employer_id", employerProfileId)
        .order("created_at", { ascending: false })
    : null;

  const [jobsRes, appsRes, membersRes, clientsRes] = await Promise.all([
    jobsQuery,
    appsQuery,
    supabase.from("organization_members").select("user_id", { count: "exact", head: true }).eq("organization_id", orgId),
    supabase.from("client_companies").select("id", { count: "exact", head: true }).eq("organization_id", orgId).eq("status", "active"),
  ]);

  const jobs = (jobsRes?.data ?? []) as { id: string; status: string; created_at: string }[];
  const apps = (appsRes?.data ?? []) as unknown as ApplicationRow[];
  const byStatus = tally(apps);
  const active = jobs.filter((j) => j.status === "active").length;
  const drafts = jobs.filter((j) => j.status === "draft").length;
  const trend = daily(apps, 30);
  const recent = apps.slice(0, 8);

  return (
    <>
      <PageHeader
        eyebrow="Employer console"
        title="Overview"
        description={`Hiring activity for ${companyName}. You are signed in as ${memberRole.replace("_", " ")}.`}
        actions={
          <Link href="/employer/people" className="btn-primary">
            Review applicants
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active jobs" value={String(active)} sub={`${jobs.length} total · ${drafts} draft`} tone="indigo" />
        <KpiCard label="Applicants" value={String(apps.length)} sub={`${byStatus.submitted ?? 0} new · ${byStatus.under_review ?? 0} under review`} />
        <KpiCard
          label="In progress"
          value={String((byStatus.shortlisted ?? 0) + (byStatus.interview ?? 0) + (byStatus.offer ?? 0))}
          sub={`${byStatus.shortlisted ?? 0} shortlisted · ${byStatus.interview ?? 0} interviewing`}
          tone="ochre"
        />
        <KpiCard label="Hired" value={String(byStatus.hired ?? 0)} sub={`${membersRes.count ?? 0} team members · ${clientsRes.count ?? 0} clients`} tone="emerald" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Applications" eyebrow="Last 30 days">
          {apps.length ? (
            <AreaChart data={trend.data} labels={trend.labels} color={CHART.indigo} />
          ) : (
            <EmptyState title="No applications yet">Applications to your jobs will appear here.</EmptyState>
          )}
        </Panel>

        <Panel title="Latest applicants" eyebrow="Newest first" actions={<Link href="/employer/people" className="text-sm font-semibold text-primary">View all</Link>}>
          {recent.length ? (
            <ul className="m-0 list-none space-y-2 p-0">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0">
                  <span className="min-w-0 truncate text-sm text-ink">{a.jobs?.title ?? "Untitled role"}</span>
                  <Pill tone={a.status === "hired" ? "ok" : a.status === "rejected" ? "danger" : a.status === "submitted" ? "info" : "warn"}>
                    {a.status.replace("_", " ")}
                  </Pill>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing yet">New applicants show up here as they apply.</EmptyState>
          )}
        </Panel>
      </div>

      {!employerProfileId ? (
        <div className="mt-4 rounded-xl border border-accentDeep/30 bg-accentTint px-4 py-3 text-sm text-ink">
          This organization has no company profile yet. Add one under{" "}
          <Link href="/employer/companies" className="font-semibold text-primary">
            Companies
          </Link>
          .
        </div>
      ) : null}
    </>
  );
}
