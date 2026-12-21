import Link from "next/link";
import { requireEmployer, requirePermission } from "@/lib/requireEmployer";
import { supabaseServer } from "@/lib/supabaseServer";
import { callRpc } from "@/lib/rpc";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/ui";
import { PAGE, Pager } from "@/components/Pager";
import { setApplicationStatus } from "./actions";

export const dynamic = "force-dynamic";

const STATUSES = ["submitted", "under_review", "shortlisted", "interview", "offer", "rejected", "hired"] as const;

type Row = {
  id: string;
  status: string;
  created_at: string;
  jobs: { id: string; title: string } | null;
  job_seeker_profiles: { profile_id: string; headline: string | null; location: string | null; profiles: { full_name: string | null; email: string | null } | null } | null;
};

function toneFor(status: string) {
  if (status === "hired") return "ok" as const;
  if (status === "rejected") return "danger" as const;
  if (status === "submitted") return "info" as const;
  return "warn" as const;
}

export default async function EmployerPeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; job?: string; page?: string }>;
}) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "applications.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const canUpdate = ctx.permissions.has("applications.update");
  const supabase = await supabaseServer();

  if (!ctx.employerProfileId) {
    return (
      <>
        <PageHeader eyebrow="Applicants" title="People" description="Everyone who has applied to your jobs." />
        <Panel title="No company profile">
          <EmptyState title="This organization has no company profile yet">
            Applicants are matched to your jobs through the company profile.
          </EmptyState>
        </Panel>
      </>
    );
  }

  // Scoped explicitly through the job's employer: `jobs` is publicly readable,
  // so the embedded !inner filter — not RLS alone — is what limits this list.
  let q = supabase
    .from("applications")
    .select(
      "id, status, created_at, jobs!inner(id, title, employer_id), job_seeker_profiles!inner(profile_id, headline, location, profiles!inner(full_name))",
      { count: "exact" },
    )
    .eq("jobs.employer_id", ctx.employerProfileId)
    .order("created_at", { ascending: false });

  if (sp.status) q = q.eq("status", sp.status);
  if (sp.job) q = q.eq("jobs.id", sp.job);
  if (sp.q) {
    const safe = sp.q.replace(/[%,()*.]/g, "");
    q = q.ilike("job_seeker_profiles.profiles.full_name", `%${safe}%`);
  }

  const [{ data, count }, { data: jobOptions }] = await Promise.all([
    q.range((page - 1) * PAGE, page * PAGE - 1),
    supabase.from("jobs").select("id, title").eq("employer_id", ctx.employerProfileId).order("created_at", { ascending: false }),
  ]);

  // Applicants' emails only through this RPC (people who applied to you).
  const seekerIds = ((data ?? []) as unknown as Row[]).map((r) => r.job_seeker_profiles?.profile_id).filter(Boolean) as string[];
  const contactRows = seekerIds.length
    ? await callRpc<{ seeker_id: string; email: string | null }>(supabase, "applicant_contacts", { p_seekers: seekerIds })
    : [];
  const emailOf = new Map(contactRows.map((c) => [c.seeker_id, c.email]));
  const rows = ((data ?? []) as unknown as Row[]).map((r) =>
    r.job_seeker_profiles?.profiles
      ? { ...r, job_seeker_profiles: { ...r.job_seeker_profiles, profiles: { ...r.job_seeker_profiles.profiles, email: emailOf.get(r.job_seeker_profiles.profile_id) ?? null } } }
      : r,
  );
  const hasFilters = Boolean(sp.q || sp.status || sp.job);

  return (
    <>
      <PageHeader
        eyebrow="Applicants"
        title="People"
        description="Everyone who has applied to your jobs. Change a stage to move someone through your process."
      />

      <Panel title="Filters" className="mb-4">
        <form className="flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1">
            <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="people-q">
              Name
            </label>
            <input id="people-q" name="q" defaultValue={sp.q ?? ""} placeholder="Search applicants" className="field" />
          </div>
          <div className="min-w-40">
            <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="people-status">
              Stage
            </label>
            <select id="people-status" name="status" defaultValue={sp.status ?? ""} className="field">
              <option value="">All stages</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-52">
            <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="people-job">
              Job
            </label>
            <select id="people-job" name="job" defaultValue={sp.job ?? ""} className="field">
              <option value="">All jobs</option>
              {(jobOptions ?? []).map((j: { id: string; title: string }) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary">
            Apply
          </button>
          {hasFilters ? (
            <Link href="/employer/people" className="btn-secondary">
              Clear
            </Link>
          ) : null}
        </form>
      </Panel>

      <Panel title="Applicants" eyebrow={`${count ?? 0} total`}>
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Job</th>
                  <th>Applied</th>
                  <th>Stage</th>
                  {canUpdate ? <th>Move to</th> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div className="font-semibold text-ink">{r.job_seeker_profiles?.profiles?.full_name ?? "Unnamed"}</div>
                      <div className="text-xs text-muted">{r.job_seeker_profiles?.headline ?? r.job_seeker_profiles?.profiles?.email ?? "—"}</div>
                    </td>
                    <td className="text-muted">{r.jobs?.title ?? "—"}</td>
                    <td className="text-muted">{new Date(r.created_at).toLocaleDateString()}</td>
                    <td>
                      <Pill tone={toneFor(r.status)}>{r.status.replace("_", " ")}</Pill>
                    </td>
                    {canUpdate ? (
                      <td>
                        <form action={setApplicationStatus} className="flex items-center gap-2">
                          <input type="hidden" name="id" value={r.id} />
                          <select name="status" defaultValue={r.status} className="field max-w-40 py-1.5 text-xs">
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s.replace("_", " ")}
                              </option>
                            ))}
                          </select>
                          <button type="submit" className="btn-secondary min-h-9 px-3 py-1.5 text-xs">
                            Save
                          </button>
                        </form>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={hasFilters ? "No applicants match those filters" : "No applicants yet"}>
            {hasFilters ? "Try clearing the filters." : "Applications to your jobs will appear here."}
          </EmptyState>
        )}
      </Panel>

      <div className="mt-4">
        <Pager page={page} count={count ?? 0} params={sp} base="/employer/people" />
      </div>
    </>
  );
}
