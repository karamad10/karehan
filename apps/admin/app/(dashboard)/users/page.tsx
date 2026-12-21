import Link from "next/link";
import { BadgeCheck, Search, Users } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/ui";
import { FilterTabs } from "@/components/FilterTabs";
import { Pager, PAGE } from "@/components/Pager";
import { SubmitButton } from "@/components/SubmitButton";
import { setEmployerVerified, setUserStatus } from "./actions";
import { setTestAccount } from "../test-data/actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { fmtAgo, fmtDate, ROLE_LABEL } from "@/lib/format";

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

type Params = { q?: string; role?: string; status?: string; test?: string; page?: string };

async function countWhere(build: (q: ReturnType<ReturnType<typeof supabaseAdmin>["from"]>) => unknown) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const q: any = build(supabaseAdmin().from("profiles").select("id", { count: "exact", head: true }));
  const { count } = await q;
  return (count as number | null) ?? 0;
}

export default async function UsersPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db
    .from("profiles")
    .select("id, full_name, email, role, status, onboarding_completed, created_at, is_test_data", { count: "exact" })
    .order("created_at", { ascending: false });
  if (sp.q) {
    // Double-quoted values keep dots (every email has one) from breaking the filter.
    const safe = sp.q.replace(/[%,()*"\\]/g, "").trim();
    if (safe) q = q.or(`full_name.ilike."%${safe}%",email.ilike."%${safe}%"`);
  }
  if (sp.role) q = q.eq("role", sp.role);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.test === "true") q = q.eq("is_test_data", true);
  q = q.range((page - 1) * PAGE, page * PAGE - 1);

  const [{ data: rawRows, count }, everyone, seekers, employers, suspended, tests] = await Promise.all([
    q,
    countWhere((x) => x),
    countWhere((x) => x.eq("role", "job_seeker")),
    countWhere((x) => x.eq("role", "employer")),
    countWhere((x) => x.eq("status", "suspended")),
    countWhere((x) => x.eq("is_test_data", true)),
  ]);
  const rows = (rawRows ?? []) as UserRow[];
  // Verification lives on the employer profile; fetch it for this page's employers only.
  const employerIds = rows.filter((u) => u.role === "employer").map((u) => u.id);
  const { data: employerRows } = employerIds.length
    ? await db.from("employer_profiles").select("profile_id, license_verified").in("profile_id", employerIds)
    : { data: [] as { profile_id: string; license_verified: boolean }[] };
  const verified = new Map((employerRows ?? []).map((e) => [e.profile_id, e.license_verified]));

  const tab = sp.status === "suspended" ? "suspended" : sp.test === "true" ? "test" : sp.role ?? "all";
  const clearHref = tab === "all" ? "/users" : tab === "suspended" ? "/users?status=suspended" : tab === "test" ? "/users?test=true" : `/users?role=${tab}`;
  const withQ = (base: string) => (sp.q ? `${base}${base.includes("?") ? "&" : "?"}q=${encodeURIComponent(sp.q)}` : base);
  const found = count ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Day to day"
        title="People"
        description="Everyone with a TalentSouq account. Search by name or email, and suspend anyone who breaks the rules."
      />

      <FilterTabs
        label="Show"
        tabs={[
          { href: withQ("/users"), label: "Everyone", count: everyone, active: tab === "all" },
          { href: withQ("/users?role=job_seeker"), label: "Job seekers", count: seekers, active: tab === "job_seeker" },
          { href: withQ("/users?role=employer"), label: "Employers", count: employers, active: tab === "employer" },
          { href: withQ("/users?role=admin"), label: "Admins", active: tab === "admin" },
          { href: withQ("/users?status=suspended"), label: "Suspended", count: suspended, active: tab === "suspended" },
          { href: withQ("/users?test=true"), label: "Test accounts", count: tests, active: tab === "test" },
        ]}
      />

      <Panel
        title={sp.q ? `Results for “${sp.q}”` : "Accounts"}
        icon={Users}
        description={`${found.toLocaleString()} ${found === 1 ? "person" : "people"}`}
        actions={
          <form className="flex gap-2" role="search">
            {sp.role ? <input type="hidden" name="role" value={sp.role} /> : null}
            {sp.status ? <input type="hidden" name="status" value={sp.status} /> : null}
            {sp.test ? <input type="hidden" name="test" value={sp.test} /> : null}
            <label className="relative">
              <span className="sr-only">Search name or email</span>
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <input name="q" defaultValue={sp.q} placeholder="Search name or email" className="field w-64 pl-9 sm:w-72" />
            </label>
            <button className="btn-primary">Search</button>
            {sp.q ? <Link href={clearHref} className="btn-ghost">Clear</Link> : null}
          </form>
        }
        bodyClassName="p-0"
      >
        {rows.length === 0 ? (
          <div className="p-5"><EmptyState title="No one matches" icon={Search}>Try a shorter search, or another tab.</EmptyState></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr><th>Person</th><th>Type</th><th>Profile</th><th>Account</th><th>Joined</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        {u.full_name || "No name yet"}
                        {verified.get(u.id) ? <span className="inline-flex items-center gap-1 text-xs text-success"><BadgeCheck size={14} aria-hidden="true" />verified</span> : null}
                        {u.is_test_data ? <Pill tone="mut">test</Pill> : null}
                      </div>
                      <div className="text-sm text-muted">{u.email}</div>
                    </td>
                    <td><Pill tone={u.role === "employer" ? "warn" : u.role === "admin" ? "mut" : "info"}>{ROLE_LABEL[u.role] ?? u.role}</Pill></td>
                    <td className="text-sm">{u.onboarding_completed ? "Finished" : <span className="text-muted">Not finished</span>}</td>
                    <td><Pill tone={u.status === "suspended" ? "danger" : "ok"}>{u.status === "suspended" ? "Suspended" : "Active"}</Pill></td>
                    <td className="whitespace-nowrap text-sm text-muted" title={fmtDate(u.created_at)}>{fmtAgo(u.created_at)}</td>
                    <td>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {u.role === "employer" && verified.has(u.id) ? (
                          <form action={setEmployerVerified}>
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="verified" value={verified.get(u.id) ? "false" : "true"} />
                            <SubmitButton tone="ghost" size="sm" title="Only for employers TRIOVATE has checked" pendingText="Saving…" doneText={null}>
                              {verified.get(u.id) ? "Unverify" : "Verify"}
                            </SubmitButton>
                          </form>
                        ) : null}
                        {u.role !== "admin" ? (
                          <form action={setTestAccount}>
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="mark" value={u.is_test_data ? "false" : "true"} />
                            <SubmitButton tone="ghost" size="sm" pendingText="Saving…" doneText={null}>
                              {u.is_test_data ? "Unmark test" : "Mark as test"}
                            </SubmitButton>
                          </form>
                        ) : null}
                        {u.role !== "admin" ? (
                          <form action={setUserStatus}>
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="status" value={u.status === "suspended" ? "active" : "suspended"} />
                            {u.status === "suspended" ? (
                              <SubmitButton tone="secondary" size="sm" pendingText="Reactivating…" doneText={null}>Reactivate</SubmitButton>
                            ) : (
                              <SubmitButton
                                tone="danger"
                                size="sm"
                                pendingText="Suspending…"
                                doneText={null}
                                confirm={`Suspend ${u.full_name || u.email}? They won't be able to use the app until you reactivate them.`}
                              >
                                Suspend
                              </SubmitButton>
                            )}
                          </form>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-5 pb-5">
          <Pager page={page} count={found} params={sp} base="/users" />
        </div>
      </Panel>
    </div>
  );
}
