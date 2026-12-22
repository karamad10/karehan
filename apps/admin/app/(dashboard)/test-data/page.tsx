import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, KpiCard, Notice, PageHeader, Panel, Pill } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDate, ROLE_LABEL } from "@/lib/format";
import { markEmails, purgeTestData, setTestAccount, setTestJob } from "./actions";

type AccountRow = { id: string; full_name: string | null; email: string; role: string; created_at: string; test_data_label: string | null };
type JobRow = { id: string; title: string; status: string; employer_id: string; created_at: string; is_test_data: boolean };

type Search = { marked?: string; asked?: string; deleted?: string; jobs?: string; files?: string; error?: string };

/**
 * Launch clean-up. Accounts are marked here or on the Users page; marked
 * accounts and jobs disappear from the public website straight away, and the
 * red button deletes all of them for good.
 */
export default async function TestDataPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin("owner");
  const sp = await searchParams;
  const db = supabaseAdmin();

  const [{ data: rawAccounts, count: accountCount }, { count: markedJobCount }, { data: rawLiveJobs }] = await Promise.all([
    db
      .from("profiles")
      .select("id, full_name, email, role, created_at, test_data_label", { count: "exact" })
      .eq("is_test_data", true)
      .neq("role", "admin")
      .order("created_at", { ascending: false })
      .limit(200),
    db.from("jobs").select("id", { count: "exact", head: true }).eq("is_test_data", true),
    db
      .from("jobs")
      .select("id, title, status, employer_id, created_at, is_test_data")
      .eq("status", "active")
      .eq("is_test_data", false)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  const accounts = (rawAccounts ?? []) as AccountRow[];

  // Live jobs on unmarked accounts: what the public board shows right now.
  const activeJobs = (rawLiveJobs ?? []) as JobRow[];
  const employerIds = [...new Set(activeJobs.map((j) => j.employer_id))];
  const { data: owners } = employerIds.length
    ? await db.from("profiles").select("id, email, is_test_data").in("id", employerIds)
    : { data: [] as { id: string; email: string; is_test_data: boolean }[] };
  const ownerById = new Map((owners ?? []).map((o) => [o.id, o]));
  const liveJobs = activeJobs
    .filter((j) => !ownerById.get(j.employer_id)?.is_test_data)
    .map((j) => ({ ...j, email: ownerById.get(j.employer_id)?.email ?? "" }));
  const marked = accountCount ?? 0;
  const markedJobs = markedJobCount ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Behind the scenes"
        title="Test data"
        description="Mark test accounts and test jobs, then delete them all in one go when you are ready to go live."
      />

      {sp.deleted ? (
        <Notice tone="ok">
          Deleted {sp.deleted} account{sp.deleted === "1" ? "" : "s"}, {sp.jobs} job{sp.jobs === "1" ? "" : "s"} and {sp.files} uploaded file{sp.files === "1" ? "" : "s"}.
        </Notice>
      ) : null}
      {sp.marked ? (
        <Notice tone="ok">
          Marked {sp.marked} of {sp.asked ?? sp.marked} email{sp.asked === "1" ? "" : "s"}
          {Number(sp.asked ?? 0) > Number(sp.marked) ? " — the rest were not found or are admin accounts." : "."}
        </Notice>
      ) : null}
      {sp.error ? (
        <Notice tone="danger">
          {sp.error === "confirm" ? "Nothing was deleted: type DELETE in the box to confirm." : `Nothing was deleted: ${sp.error}`}
        </Notice>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Test accounts" value={marked.toLocaleString()} sub="Marked, never admins" />
        <KpiCard label="Test jobs" value={markedJobs.toLocaleString()} sub="Deleted with the accounts" />
        <KpiCard label="Live jobs still public" value={liveJobs.length.toLocaleString()} sub="On unmarked accounts" />
      </div>

      <Panel title="Mark accounts by email" eyebrow="Step 1">
        <form action={markEmails} className="grid gap-3">
          <textarea
            name="emails"
            rows={4}
            className="field font-mono text-sm"
            placeholder={"x@x.com\nk@kk.co\nemployer.demo@talentsouq.it.com"}
          />
          <p className="text-xs text-muted">
            One per line or comma separated. Marked accounts and their jobs leave the public website immediately; nothing is deleted
            until step 3. Admin accounts are skipped. You can also mark accounts one by one on the People page.
          </p>
          <div>
            <SubmitButton pendingText="Marking…" doneText={null}>Mark as test</SubmitButton>
          </div>
        </form>
      </Panel>

      <Panel title="Marked accounts" eyebrow={`Step 2 · ${marked.toLocaleString()} marked`}>
        {accounts.length === 0 ? <EmptyState title="No accounts are marked as test data" /> : null}
        {accounts.length ? (
          <div className="-mx-5 overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Label</th><th>Joined</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="font-medium">{a.full_name ?? "Unnamed user"}</td>
                    <td className="text-muted">{a.email}</td>
                    <td>{ROLE_LABEL[a.role] ?? a.role}</td>
                    <td>{a.test_data_label ? <Pill tone="mut">{a.test_data_label}</Pill> : <span className="text-muted">—</span>}</td>
                    <td className="whitespace-nowrap text-muted">{fmtDate(a.created_at)}</td>
                    <td className="text-right">
                      <form action={setTestAccount}>
                        <input type="hidden" name="id" value={a.id} />
                        <input type="hidden" name="mark" value="false" />
                        <SubmitButton tone="ghost" size="sm" pendingText="Saving…" doneText={null}>Keep (unmark)</SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {marked > accounts.length ? <p className="mt-3 text-xs text-muted">Showing the newest {accounts.length}.</p> : null}
      </Panel>

      <Panel title="Live jobs on unmarked accounts" eyebrow="What the public website shows">
        {liveJobs.length === 0 ? <EmptyState title="No live jobs on unmarked accounts" /> : null}
        {liveJobs.length ? (
          <div className="-mx-5 overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr><th>Job</th><th>Account</th><th>Posted</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {liveJobs.map((j) => (
                  <tr key={j.id}>
                    <td className="font-medium">{j.title}</td>
                    <td className="text-muted">{j.email}</td>
                    <td className="whitespace-nowrap text-muted">{fmtDate(j.created_at)}</td>
                    <td className="text-right">
                      <form action={setTestJob}>
                        <input type="hidden" name="id" value={j.id} />
                        <input type="hidden" name="mark" value="true" />
                        <SubmitButton tone="ghost" size="sm" pendingText="Marking…" doneText={null}>Mark job as test</SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="mt-3 text-xs text-muted">
          Mark a single job when a real account posted a test job. To remove a whole test account, mark the account in step 1 or on the{" "}
          <Link href="/users" className="font-medium text-ink underline">People</Link> page.
        </p>
      </Panel>

      <Panel title="Delete all test data" eyebrow="Step 3 · cannot be undone" className="ring-1 ring-danger/30">
        <form action={purgeTestData} className="grid gap-3">
          <p className="text-sm text-ink">
            Permanently deletes {marked.toLocaleString()} marked account{marked === 1 ? "" : "s"} — with their profiles, jobs, applications,
            messages and uploaded files — and every job marked as test. Admin accounts are never deleted.
          </p>
          <label className="field-label" htmlFor="confirm">Type DELETE to confirm</label>
          <input id="confirm" name="confirm" autoComplete="off" className="field max-w-xs font-mono" placeholder="DELETE" />
          <div>
            <SubmitButton tone="danger" pendingText="Deleting…" doneText={null} disabled={marked === 0 && markedJobs === 0}>Delete all test data</SubmitButton>
          </div>
        </form>
      </Panel>
    </div>
  );
}
