import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { EmptyState, KpiCard, PageHeader, Panel, Pill } from "@/components/ui";
import { Pager, PAGE } from "@/components/Pager";
import { setEmployerVerified, setUserStatus } from "./actions";
import { setTestAccount } from "../test-data/actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { fmtDate } from "@/lib/format";

type UserRow = {
  id: string;
  full_name: string | null;
  email: string;
  role: string;
  status: string;
  onboarding_completed: boolean;
  created_at: string;
  is_test_data: boolean;
};

async function metricCount(table: string, build?: (q: ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) => ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) {
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from(table as "profiles").select("*", { count: "exact", head: true });
  if (build) q = build(q);
  const { count } = await q;
  return count ?? 0;
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; test?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from("profiles").select("id, full_name, email, role, status, onboarding_completed, created_at, is_test_data", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.q) {
    // Double-quoted values keep dots (every email has one) from breaking the filter.
    const safe = sp.q.replace(/[%,()*"\\]/g, "").trim();
    if (safe) q = q.or(`full_name.ilike."%${safe}%",email.ilike."%${safe}%"`);
  }
  if (sp.role) q = q.eq("role", sp.role);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.test === "true") q = q.eq("is_test_data", true);
  q = q.range((page - 1) * PAGE, page * PAGE - 1);
  const [{ data: rawRows, count }, totalUsers, seekers, employers, admins, activeUsers, suspendedUsers] = await Promise.all([
    q,
    metricCount("profiles"),
    metricCount("profiles", (query) => query.eq("role", "job_seeker")),
    metricCount("profiles", (query) => query.eq("role", "employer")),
    metricCount("profiles", (query) => query.eq("role", "admin")),
    metricCount("profiles", (query) => query.eq("status", "active")),
    metricCount("profiles", (query) => query.eq("status", "suspended")),
  ]);
  const rows = (rawRows ?? []) as UserRow[];
  // Verification lives on the employer profile; fetch it for this page's employers only.
  const employerIds = rows.filter((u) => u.role === "employer").map((u) => u.id);
  const { data: employerRows } = employerIds.length
    ? await db.from("employer_profiles").select("profile_id, license_verified").in("profile_id", employerIds)
    : { data: [] as { profile_id: string; license_verified: boolean }[] };
  const verified = new Map((employerRows ?? []).map((e) => [e.profile_id, e.license_verified]));
  const filtered = count ?? 0;
  const hasFilters = Boolean(sp.q || sp.role || sp.status || sp.test);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Account control"
        title="Users"
        description="Search, segment, and moderate every account in the marketplace."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total users" value={totalUsers.toLocaleString()} sub={`${activeUsers} active · ${suspendedUsers} suspended`} />
        <KpiCard label="Job seekers" value={seekers.toLocaleString()} sub="Candidate accounts" />
        <KpiCard label="Employers" value={employers.toLocaleString()} sub="Hiring accounts" />
        <KpiCard label="Admins" value={admins.toLocaleString()} sub="Panel access" tone={admins > 0 ? "indigo" : "default"} />
      </div>

      <Panel title="Directory" eyebrow={`${filtered.toLocaleString()} result${filtered === 1 ? "" : "s"}`}>
        <form className="mb-4 grid gap-3 lg:grid-cols-[minmax(240px,1fr)_180px_180px_160px_auto_auto]">
          <input name="q" defaultValue={sp.q} placeholder="Search name or email" className="field" />
          <select name="role" defaultValue={sp.role ?? ""} className="field">
            <option value="">All roles</option><option value="job_seeker">Seeker</option><option value="employer">Employer</option><option value="admin">Admin</option>
          </select>
          <select name="status" defaultValue={sp.status ?? ""} className="field">
            <option value="">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option>
          </select>
          <select name="test" defaultValue={sp.test ?? ""} className="field">
            <option value="">All accounts</option><option value="true">Test data only</option>
          </select>
          <button className="btn-primary">Filter</button>
          {hasFilters ? <a href="/users" className="btn-secondary">Clear</a> : null}
        </form>

        {rows.length === 0 ? <EmptyState title="No users match this view" /> : null}
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="admin-table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Profile</th><th>Status</th><th>Joined</th><th className="text-right">Action</th></tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td className="font-semibold">
                    {u.full_name ?? "Unnamed user"}
                    {u.is_test_data ? <span className="ml-2"><Pill tone="mut">test</Pill></span> : null}
                    {verified.get(u.id) ? <span className="ml-2"><Pill tone="ok">verified</Pill></span> : null}
                  </td>
                  <td className="text-muted">{u.email}</td>
                  <td className="capitalize">{u.role.replace("_", " ")}</td>
                  <td><Pill tone={u.onboarding_completed ? "ok" : "warn"}>{u.onboarding_completed ? "complete" : "incomplete"}</Pill></td>
                  <td><Pill tone={u.status === "suspended" ? "danger" : "ok"}>{u.status}</Pill></td>
                  <td className="text-muted">{fmtDate(u.created_at)}</td>
                  <td className="text-right">
                    <div className="flex justify-end gap-2">
                    {u.role === "employer" && verified.has(u.id) ? (
                      <form action={setEmployerVerified}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="verified" value={verified.get(u.id) ? "false" : "true"} />
                        <button className="btn-secondary min-h-9 px-3 py-1.5 text-xs" title="Only for employers TRIOVATE has vetted">
                          {verified.get(u.id) ? "Unverify" : "Verify"}
                        </button>
                      </form>
                    ) : null}
                    {u.role !== "admin" ? (
                      <form action={setTestAccount}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="mark" value={u.is_test_data ? "false" : "true"} />
                        <button className="btn-secondary min-h-9 px-3 py-1.5 text-xs">{u.is_test_data ? "Unmark test" : "Mark as test"}</button>
                      </form>
                    ) : null}
                    <form action={setUserStatus}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="status" value={u.status === "suspended" ? "active" : "suspended"} />
                      <button className={u.status === "suspended" ? "btn-secondary min-h-9 px-3 py-1.5 text-xs" : "btn-danger"}>
                        {u.status === "suspended" ? "Reactivate" : "Suspend"}
                      </button>
                    </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Pager page={page} count={count ?? 0} params={sp} base="/users" />
    </div>
  );
}
