import Link from "next/link";
import { Briefcase, Info, Scale, Search, Star } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/ui";
import { FilterTabs } from "@/components/FilterTabs";
import { Pager, PAGE } from "@/components/Pager";
import { SubmitButton } from "@/components/SubmitButton";
import { markCriteriaReviewed, setJobHidden, setJobStatus } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { fmtAgo, fmtDate } from "@/lib/format";

type JobRow = {
  id: string;
  title: string;
  status: string;
  is_featured: boolean;
  hidden_by_admin: boolean;
  moderation_reason: string | null;
  created_at: string;
  category: string | null;
  location_text: string | null;
  application_deadline: string;
  criteria_flags: string[];
  criteria_reviewed_at: string | null;
  employer_profiles: { company_name: string | null } | null;
};

/** Plain names for the protected criteria a job sets or mentions (B5, Q6). */
const CRITERION_LABEL: Record<string, string> = {
  gender: "Gender", age: "Age", nationality: "Nationality", religion: "Religion",
  marital_status: "Marital status", pregnancy: "Pregnancy", ethnicity: "Ethnicity",
  disability: "Health or disability", photo: "Photo",
};

type Params = { q?: string; status?: string; featured?: string; hidden?: string; review?: string; page?: string };

async function countWhere(build: (q: ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) => unknown) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const q: any = build(supabaseAdmin().from("jobs").select("id", { count: "exact", head: true }));
  const { count } = await q;
  return (count as number | null) ?? 0;
}

const STATUS_LABEL: Record<string, string> = { active: "Open", paused: "Paused", closed: "Closed", draft: "Draft" };

export default async function JobsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db
    .from("jobs")
    .select("id, title, status, is_featured, hidden_by_admin, moderation_reason, created_at, category, location_text, application_deadline, criteria_flags, criteria_reviewed_at, employer_profiles(company_name)", { count: "exact" })
    .order("created_at", { ascending: false });
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%,()*"\\]/g, "")}%`);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.status === "active") q = q.eq("hidden_by_admin", false);
  if (sp.featured === "true") q = q.eq("is_featured", true);
  if (sp.hidden === "true") q = q.eq("hidden_by_admin", true);
  if (sp.review === "true") q = q.not("criteria_flags", "eq", "{}").is("criteria_reviewed_at", null);
  q = q.range((page - 1) * PAGE, page * PAGE - 1);

  const [{ data: rawRows, count }, all, live, paused, closed, featured, hidden, toReview] = await Promise.all([
    q,
    countWhere((x) => x),
    countWhere((x) => x.eq("status", "active").eq("hidden_by_admin", false)),
    countWhere((x) => x.eq("status", "paused")),
    countWhere((x) => x.eq("status", "closed")),
    countWhere((x) => x.eq("is_featured", true)),
    countWhere((x) => x.eq("hidden_by_admin", true)),
    countWhere((x) => x.not("criteria_flags", "eq", "{}").is("criteria_reviewed_at", null)),
  ]);
  const rows = (rawRows ?? []) as unknown as JobRow[];
  const found = count ?? 0;
  const tab = sp.review === "true" ? "review" : sp.hidden === "true" ? "hidden" : sp.featured === "true" ? "featured" : sp.status ?? "all";
  const clearHref = tab === "review" ? "/jobs?review=true" : tab === "all" ? "/jobs" : tab === "hidden" ? "/jobs?hidden=true" : tab === "featured" ? "/jobs?featured=true" : `/jobs?status=${tab}`;
  const withQ = (base: string) => (sp.q ? `${base}${base.includes("?") ? "&" : "?"}q=${encodeURIComponent(sp.q)}` : base);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Day to day"
        title="Jobs"
        description="Every job posted on TalentSouq. Hide a job that breaks the rules, or close one that's no longer hiring."
      />

      <FilterTabs
        label="Show"
        tabs={[
          { href: withQ("/jobs"), label: "All jobs", count: all, active: tab === "all" },
          { href: withQ("/jobs?status=active"), label: "Live in the app", count: live, active: tab === "active" },
          { href: withQ("/jobs?status=paused"), label: "Paused", count: paused, active: tab === "paused" },
          { href: withQ("/jobs?status=closed"), label: "Closed", count: closed, active: tab === "closed" },
          { href: withQ("/jobs?featured=true"), label: "Featured", count: featured, active: tab === "featured" },
          { href: withQ("/jobs?hidden=true"), label: "Hidden by us", count: hidden, active: tab === "hidden" },
          { href: withQ("/jobs?review=true"), label: "To review", count: toReview, active: tab === "review" },
        ]}
      />

      <Panel
        title={sp.q ? `Results for “${sp.q}”` : "Job listings"}
        icon={Briefcase}
        description={`${found.toLocaleString()} job${found === 1 ? "" : "s"}`}
        actions={
          <form className="flex gap-2" role="search">
            {sp.status ? <input type="hidden" name="status" value={sp.status} /> : null}
            {sp.featured ? <input type="hidden" name="featured" value={sp.featured} /> : null}
            {sp.hidden ? <input type="hidden" name="hidden" value={sp.hidden} /> : null}
            {sp.review ? <input type="hidden" name="review" value={sp.review} /> : null}
            <label className="relative">
              <span className="sr-only">Search title</span>
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <input name="q" defaultValue={sp.q} placeholder="Search title" className="field w-64 pl-9 sm:w-72" />
            </label>
            <button className="btn-primary">Search</button>
            {sp.q ? <Link href={clearHref} className="btn-ghost">Clear</Link> : null}
          </form>
        }
        bodyClassName="p-0"
      >
        <div className="flex items-start gap-2 border-b border-lineSoft bg-paper/60 px-5 py-3 text-sm text-muted">
          <Info size={16} className="mt-0.5 flex-none" aria-hidden="true" />
          {tab === "review" ? (
            <span>These jobs set or mention <strong className="font-medium text-ink">gender, nationality, age</strong> or another protected trait. UAE law allows this only in specific cases (for example Emiratisation roles). If it&apos;s genuine, mark it <strong className="font-medium text-ink">OK</strong>. If not, <strong className="font-medium text-ink">Hide</strong> it and contact the employer. A job comes back here if the employer adds a new one.</span>
          ) : (
            <span><strong className="font-medium text-ink">Hide</strong> takes a job out of the app (only we can undo it). <strong className="font-medium text-ink">Close</strong> stops new applications, as if the employer closed it.</span>
          )}
        </div>
        {rows.length === 0 ? (
          <div className="p-5"><EmptyState title="No jobs here" icon={Search}>Try a shorter search, or another tab.</EmptyState></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr><th>Job</th><th>Status</th><th>Apply by</th><th>Posted</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((j) => (
                  <tr key={j.id}>
                    <td>
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        {j.title}
                        {j.is_featured ? <span className="inline-flex items-center gap-1 text-xs text-onPrimaryTint"><Star size={13} aria-hidden="true" />featured</span> : null}
                      </div>
                      <div className="text-sm text-muted">
                        {[j.employer_profiles?.company_name, j.location_text, j.category].filter(Boolean).join(" · ") || "No details"}
                      </div>
                      {j.hidden_by_admin && j.moderation_reason ? <div className="mt-1 text-xs text-danger">Hidden: {j.moderation_reason}</div> : null}
                      {j.criteria_flags?.length ? (
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted">
                          <Scale size={13} aria-hidden="true" />
                          {j.criteria_flags.map((c) => CRITERION_LABEL[c] ?? c).join(", ")}
                          {j.criteria_reviewed_at ? <span>· reviewed {fmtAgo(j.criteria_reviewed_at)}</span> : null}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {j.hidden_by_admin ? <Pill tone="danger">Hidden</Pill> : null}
                        {j.criteria_flags?.length && !j.criteria_reviewed_at ? <Pill tone="warn">To review</Pill> : null}
                        <Pill tone={j.status === "active" ? "ok" : j.status === "paused" ? "warn" : "mut"}>{STATUS_LABEL[j.status] ?? j.status}</Pill>
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-sm text-muted">{fmtDate(j.application_deadline)}</td>
                    <td className="whitespace-nowrap text-sm text-muted" title={fmtDate(j.created_at)}>{fmtAgo(j.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        {j.criteria_flags?.length && !j.criteria_reviewed_at ? (
                          <form action={markCriteriaReviewed}>
                            <input type="hidden" name="id" value={j.id} />
                            <SubmitButton tone="secondary" size="sm" pendingText="Saving…" doneText={null}>OK, reviewed</SubmitButton>
                          </form>
                        ) : null}
                        <form action={setJobStatus}>
                          <input type="hidden" name="id" value={j.id} />
                          <input type="hidden" name="status" value={j.status === "closed" ? "active" : "closed"} />
                          <SubmitButton tone="ghost" size="sm" pendingText={j.status === "closed" ? "Reopening…" : "Closing…"} doneText={null}>
                            {j.status === "closed" ? "Reopen" : "Close"}
                          </SubmitButton>
                        </form>
                        <form action={setJobHidden}>
                          <input type="hidden" name="id" value={j.id} />
                          <input type="hidden" name="hidden" value={(!j.hidden_by_admin).toString()} />
                          {j.hidden_by_admin ? (
                            <SubmitButton tone="secondary" size="sm" pendingText="Showing…" doneText={null}>Unhide</SubmitButton>
                          ) : (
                            <SubmitButton tone="danger" size="sm" pendingText="Hiding…" doneText={null}>Hide</SubmitButton>
                          )}
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-5 pb-5">
          <Pager page={page} count={found} params={sp} base="/jobs" />
        </div>
      </Panel>
    </div>
  );
}
