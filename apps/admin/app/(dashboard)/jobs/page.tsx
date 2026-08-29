import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { EmptyState, KpiCard, PageHeader, Panel, Pill } from "@/components/ui";
import { Pager, PAGE } from "@/components/Pager";
import { setJobHidden, setJobStatus } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { fmtDate } from "@/lib/format";
import Link from "next/link";

type JobRow = {
  id: string;
  title: string;
  status: string;
  is_featured: boolean;
  hidden_by_admin: boolean;
  employer_id: string;
  created_at: string;
  category: string | null;
  location_text: string | null;
  application_deadline: string;
};

async function metricCount(table: string, build?: (q: ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) => ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) {
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from(table as "jobs").select("*", { count: "exact", head: true });
  if (build) q = build(q);
  const { count } = await q;
  return count ?? 0;
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; featured?: string; hidden?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from("jobs").select("id, title, status, is_featured, hidden_by_admin, employer_id, created_at, category, location_text, application_deadline", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.q) q = q.ilike("title", `%${sp.q}%`);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.featured === "true") q = q.eq("is_featured", true);
  if (sp.hidden === "true") q = q.eq("hidden_by_admin", true);
  q = q.range((page - 1) * PAGE, page * PAGE - 1);
  const [{ data: rawRows, count }, totalJobs, activeJobs, pausedJobs, closedJobs, featuredJobs, hiddenJobs] = await Promise.all([
    q,
    metricCount("jobs"),
    metricCount("jobs", (query) => query.eq("status", "active").eq("hidden_by_admin", false)),
    metricCount("jobs", (query) => query.eq("status", "paused")),
    metricCount("jobs", (query) => query.eq("status", "closed")),
    metricCount("jobs", (query) => query.eq("is_featured", true)),
    metricCount("jobs", (query) => query.eq("hidden_by_admin", true)),
  ]);
  const rows = (rawRows ?? []) as JobRow[];
  const filtered = count ?? 0;
  const hasFilters = Boolean(sp.q || sp.status || sp.featured || sp.hidden);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Listing control"
        title="Jobs"
        description="Review live inventory, featured listings, and moderation actions."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Total" value={totalJobs.toLocaleString()} sub="All listings" />
        <KpiCard label="Active" value={activeJobs.toLocaleString()} sub="Visible in marketplace" tone="emerald" />
        <KpiCard label="Paused" value={pausedJobs.toLocaleString()} sub="Temporarily stopped" />
        <KpiCard label="Featured" value={featuredJobs.toLocaleString()} sub="Boosted listings" tone="ochre" />
        <KpiCard label="Hidden" value={hiddenJobs.toLocaleString()} sub={`${closedJobs} closed`} tone={hiddenJobs > 0 ? "danger" : "default"} />
      </div>

      <Panel title="Listings" eyebrow={`${filtered.toLocaleString()} result${filtered === 1 ? "" : "s"}`}>
        <form className="mb-4 grid gap-3 xl:grid-cols-[minmax(240px,1fr)_170px_170px_170px_auto_auto]">
          <input name="q" defaultValue={sp.q} placeholder="Search title" className="field" />
          <select name="status" defaultValue={sp.status ?? ""} className="field">
            <option value="">Any status</option><option value="active">Active</option><option value="paused">Paused</option><option value="closed">Closed</option>
          </select>
          <select name="featured" defaultValue={sp.featured ?? ""} className="field"><option value="">Featured: any</option><option value="true">Featured only</option></select>
          <select name="hidden" defaultValue={sp.hidden ?? ""} className="field"><option value="">Hidden: any</option><option value="true">Hidden only</option></select>
          <button className="btn-primary">Filter</button>
          {hasFilters ? <Link href="/jobs" className="btn-secondary">Clear</Link> : null}
        </form>

        {rows.length === 0 ? <EmptyState title="No jobs match this view" /> : null}
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="admin-table">
            <thead>
              <tr><th>Title</th><th>Category</th><th>Status</th><th>Flags</th><th>Deadline</th><th>Posted</th><th className="text-right">Actions</th></tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr key={j.id}>
                  <td>
                    <div className="font-semibold">{j.title}</div>
                    <div className="text-xs text-muted">{j.location_text ?? "No location"}</div>
                  </td>
                  <td className="text-muted">{j.category ?? "Uncategorized"}</td>
                  <td><Pill tone={j.status === "active" ? "ok" : j.status === "paused" ? "warn" : "mut"}>{j.status}</Pill></td>
                  <td className="space-x-1">
                    {j.is_featured ? <Pill tone="warn">featured</Pill> : null}
                    {j.hidden_by_admin ? <Pill tone="danger">hidden</Pill> : null}
                    {!j.is_featured && !j.hidden_by_admin ? <span className="text-xs text-muted">None</span> : null}
                  </td>
                  <td className="text-muted">{fmtDate(j.application_deadline)}</td>
                  <td className="text-muted">{fmtDate(j.created_at)}</td>
                  <td className="text-right">
                    <div className="flex justify-end gap-2">
                      <form action={setJobHidden}>
                        <input type="hidden" name="id" value={j.id} /><input type="hidden" name="hidden" value={(!j.hidden_by_admin).toString()} />
                        <button className={j.hidden_by_admin ? "btn-secondary min-h-9 px-3 py-1.5 text-xs" : "btn-danger"}>{j.hidden_by_admin ? "Unhide" : "Hide"}</button>
                      </form>
                      <form action={setJobStatus}>
                        <input type="hidden" name="id" value={j.id} /><input type="hidden" name="status" value={j.status === "closed" ? "active" : "closed"} />
                        <button className="btn-secondary min-h-9 px-3 py-1.5 text-xs">{j.status === "closed" ? "Reopen" : "Close"}</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Pager page={page} count={count ?? 0} params={sp} base="/jobs" />
    </div>
  );
}
