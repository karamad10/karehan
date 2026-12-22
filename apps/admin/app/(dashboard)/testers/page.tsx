import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, KpiCard, Notice, PageHeader, Panel, Pill } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtDate } from "@/lib/format";
import { addTesters, removeTester } from "./actions";

type Search = { added?: string; error?: string };

type Tester = {
  email: string;
  store: string;
  user_id: string | null;
  full_name: string | null;
  role: string | null;
  email_confirmed: boolean | null;
  signed_up_at: string | null;
  last_sign_in_at: string | null;
  /** Latest app open (session refresh) or sign-in, whichever is later. */
  last_seen_at: string | null;
  devices: string[];
};

const DAY = 864e5;
const STORE_LABEL: Record<string, string> = { play: "Google Play", testflight: "TestFlight", both: "Both" };

const daysSince = (s: string) => Math.floor((Date.now() - new Date(s).getTime()) / DAY);

function ago(s: string | null) {
  if (!s) return "Never";
  const days = daysSince(s);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

/**
 * Beta testers. Google Play shows only how many testers opted in, never who,
 * so this lists the invited emails next to their TalentSouq account (matched
 * by email) to show who has actually signed up and used the app.
 */
export default async function TestersPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin("owner");
  const sp = await searchParams;
  const { data, error } = await supabaseAdmin().rpc("admin_beta_testers");
  const testers = (data ?? []) as unknown as Tester[];

  const withAccount = testers.filter((t) => t.user_id);
  const active7 = withAccount.filter((t) => t.last_seen_at && daysSince(t.last_seen_at) < 7);
  const noAccount = testers.length - withAccount.length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Behind the scenes"
        title="Testers"
        description="Who you invited, and whether they have signed up in the app with the same email. Google Play shows only the number who opted in (Play Console → Dashboard), never who."
      />

      {sp.added ? (
        <Notice tone="ok">
          {sp.added === "0" ? "No valid emails found." : `Saved ${sp.added} email${sp.added === "1" ? "" : "s"} (already listed ones are kept as they were).`}
        </Notice>
      ) : null}
      {sp.error || error ? (
        <Notice tone="danger">{sp.error ?? error?.message}</Notice>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-4">
        <KpiCard label="Invited" value={testers.length.toLocaleString()} sub="Emails on this list" />
        <KpiCard label="Have an account" value={withAccount.length.toLocaleString()} sub="Same email in the app" />
        <KpiCard label="Active this week" value={active7.length.toLocaleString()} sub="Opened the app, last 7 days" />
        <KpiCard label="No account yet" value={noAccount.toLocaleString()} sub="Nudge these, or they used another email" />
      </div>

      <Panel title="Invited testers" eyebrow={`${testers.length} on the list`}>
        {testers.length === 0 ? <EmptyState title="No testers yet">Add the emails from Play Console or TestFlight below.</EmptyState> : null}
        {testers.length ? (
          <div className="-mx-5 overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Email</th><th>Store</th><th>Account</th><th>Name</th><th>Signed up</th><th>Last used</th><th>Device</th><th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {testers.map((t) => (
                  <tr key={t.email}>
                    <td className="font-medium">{t.email}</td>
                    <td className="text-muted">{STORE_LABEL[t.store] ?? t.store}</td>
                    <td>
                      {!t.user_id ? (
                        <Pill tone="mut">No account</Pill>
                      ) : !t.email_confirmed ? (
                        <Pill tone="warn">Email not confirmed</Pill>
                      ) : (
                        <Pill tone="ok">{t.role === "employer" ? "Employer" : t.role === "admin" ? "Admin" : "Job seeker"}</Pill>
                      )}
                    </td>
                    <td className="text-muted">{t.full_name ?? "—"}</td>
                    <td className="whitespace-nowrap text-muted">{fmtDate(t.signed_up_at)}</td>
                    <td className={t.last_seen_at ? "" : "text-muted"}>{t.user_id ? ago(t.last_seen_at) : "—"}</td>
                    <td className="text-muted">{t.devices?.length ? t.devices.map((d) => (d === "ios" ? "iPhone" : d === "android" ? "Android" : d === "web" ? "Website" : d)).join(", ") : "—"}</td>
                    <td className="text-right">
                      <form action={removeTester}>
                        <input type="hidden" name="email" value={t.email} />
                        <SubmitButton tone="ghost" size="sm" pendingText="Removing…" doneText={null}>Remove</SubmitButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="mt-3 text-xs text-muted">
          &ldquo;Last used&rdquo; is the last time the app (or website) was opened while signed in, to within about an hour. &ldquo;Device&rdquo; comes from those sessions and from notification sign-ups.
        </p>
      </Panel>

      <Panel title="Add testers" eyebrow="Paste from Play Console or TestFlight">
        <form action={addTesters} className="grid gap-3">
          <textarea name="emails" rows={4} className="field font-mono text-sm" placeholder={"name@gmail.com\nother@gmail.com"} />
          <div className="flex flex-wrap items-center gap-3">
            <select name="store" className="field max-w-xs" defaultValue="play">
              <option value="play">Google Play</option>
              <option value="testflight">TestFlight</option>
              <option value="both">Both</option>
            </select>
            <SubmitButton pendingText="Adding…" doneText={null}>Add testers</SubmitButton>
          </div>
          <p className="text-xs text-muted">One per line or comma separated. This list is only for you; it does not invite anyone.</p>
        </form>
      </Panel>
    </div>
  );
}
