import { History, Megaphone, Send } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fmtDateTime } from "@/lib/format";
import { sendBroadcast } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

type BroadcastRow = {
  id: string;
  created_at: string;
  title: string;
  segment: string;
  sent_count: number;
};

const SEGMENT_LABEL: Record<string, string> = { all: "Everyone", seekers: "Job seekers", employers: "Employers" };

export default async function BroadcastsPage() {
  await requireAdmin("owner");
  const db = supabaseAdmin();
  const [{ data: historyRaw }, { count: allUsers }, { count: seekers }, { count: employers }] = await Promise.all([
    db.from("broadcasts").select("*").order("created_at", { ascending: false }).limit(50),
    db.from("profiles").select("*", { count: "exact", head: true }).in("role", ["job_seeker", "employer"]).eq("status", "active"),
    db.from("profiles").select("*", { count: "exact", head: true }).eq("role", "job_seeker").eq("status", "active"),
    db.from("profiles").select("*", { count: "exact", head: true }).eq("role", "employer").eq("status", "active"),
  ]);
  const history = (historyRaw ?? []) as BroadcastRow[];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Grow"
        title="Announcements"
        description="Send a notification to everyone's phone, or just to job seekers or employers. It also appears in their Alerts tab in the app."
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <Panel title="Write an announcement" icon={Megaphone}>
          <form action={sendBroadcast} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Who should get it?</span>
              <select name="segment" className="field">
                <option value="all">Everyone ({(allUsers ?? 0).toLocaleString()} people)</option>
                <option value="seekers">Job seekers ({(seekers ?? 0).toLocaleString()})</option>
                <option value="employers">Employers ({(employers ?? 0).toLocaleString()})</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Title</span>
              <input name="title" required maxLength={120} placeholder="Title" className="field" />
              <span className="field-hint">Short and clear, like &ldquo;New jobs in Dubai this week&rdquo;. Up to 120 characters.</span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Message</span>
              <textarea name="body" required maxLength={500} placeholder="Message" rows={5} className="field resize-y" />
              <span className="field-hint">Up to 500 characters. Phones show the first line or two.</span>
            </label>
            <div className="flex items-center gap-3 border-t border-lineSoft pt-4">
              <SubmitButton pendingText="Sending…" doneText="Sent" confirm="Send this announcement now? It goes straight to people's phones and can't be taken back.">
                <Send size={16} aria-hidden="true" /> Send broadcast
              </SubmitButton>
              <span className="text-sm text-muted">Only active accounts receive it.</span>
            </div>
          </form>
        </Panel>

        <Panel title="Sent before" icon={History} description="The latest 50" bodyClassName="p-0">
          {history.length === 0 ? (
            <div className="p-5"><EmptyState title="Nothing sent yet" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="admin-table min-w-[520px]">
                <thead><tr><th>When</th><th>Title</th><th>To</th><th className="text-right">Reached</th></tr></thead>
                <tbody>
                  {history.map((b) => (
                    <tr key={b.id}>
                      <td className="whitespace-nowrap text-sm text-muted">{fmtDateTime(b.created_at)}</td>
                      <td className="font-medium">{b.title}</td>
                      <td><Pill tone="info">{SEGMENT_LABEL[b.segment] ?? b.segment}</Pill></td>
                      <td className="tabular text-right">{b.sent_count.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
