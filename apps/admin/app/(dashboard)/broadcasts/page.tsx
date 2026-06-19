import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fmtDate } from "@/lib/format";
import { sendBroadcast } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, KpiCard, PageHeader, Panel, Pill } from "@/components/ui";

type BroadcastRow = {
  id: string;
  created_at: string;
  title: string;
  segment: string;
  sent_count: number;
};

export default async function BroadcastsPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  const [{ data: historyRaw }, { count: allUsers }, { count: seekers }, { count: employers }] = await Promise.all([
    db.from("broadcasts").select("*").order("created_at", { ascending: false }).limit(50),
    db.from("profiles").select("*", { count: "exact", head: true }).in("role", ["job_seeker", "employer"]).eq("status", "active"),
    db.from("profiles").select("*", { count: "exact", head: true }).eq("role", "job_seeker").eq("status", "active"),
    db.from("profiles").select("*", { count: "exact", head: true }).eq("role", "employer").eq("status", "active"),
  ]);
  const history = (historyRaw ?? []) as BroadcastRow[];
  const totalSent = history.reduce((sum, row) => sum + row.sent_count, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Comms control"
        title="Broadcasts"
        description="Compose segmented notifications and audit recent sends."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active recipients" value={(allUsers ?? 0).toLocaleString()} sub="Seekers and employers" />
        <KpiCard label="Seekers" value={(seekers ?? 0).toLocaleString()} sub="Active accounts" />
        <KpiCard label="Employers" value={(employers ?? 0).toLocaleString()} sub="Active accounts" />
        <KpiCard label="Sent from history" value={totalSent.toLocaleString()} sub={`${history.length} broadcasts shown`} tone="indigo" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <Panel title="Compose" eyebrow="New message">
          <form action={sendBroadcast} className="space-y-3">
            <input name="title" required placeholder="Title" className="field" />
            <textarea name="body" required placeholder="Message" rows={5} className="field resize-y" />
            <div className="grid gap-3 sm:grid-cols-[minmax(180px,1fr)_auto]">
              <select name="segment" className="field">
                <option value="all">All active users</option><option value="seekers">Job seekers</option><option value="employers">Employers</option>
              </select>
              <button className="btn-primary">Send broadcast</button>
            </div>
          </form>
        </Panel>

        <Panel title="History" eyebrow="Latest 50">
          {history.length === 0 ? <EmptyState title="No broadcasts sent yet" /> : null}
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="admin-table min-w-[620px]">
              <thead><tr><th>When</th><th>Title</th><th>Segment</th><th>Sent</th></tr></thead>
              <tbody>
                {history.map((b) => (
                  <tr key={b.id}>
                    <td className="text-muted">{fmtDate(b.created_at)}</td>
                    <td className="font-semibold">{b.title}</td>
                    <td><Pill tone="info">{b.segment}</Pill></td>
                    <td>{b.sent_count.toLocaleString()}</td>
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
