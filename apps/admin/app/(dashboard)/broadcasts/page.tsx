import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fmtDate } from "@/lib/format";
import { sendBroadcast } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";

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
  const { data: historyRaw } = await db.from("broadcasts").select("*").order("created_at", { ascending: false }).limit(50);
  const history = (historyRaw ?? []) as BroadcastRow[];

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-semibold">Broadcasts</h1>
      <form action={sendBroadcast} className="bg-surface border border-line rounded-2xl p-4 space-y-3">
        <input name="title" required placeholder="Title" className="w-full border border-line rounded-lg px-3 py-2 text-sm" />
        <textarea name="body" required placeholder="Message" rows={3} className="w-full border border-line rounded-lg px-3 py-2 text-sm" />
        <div className="flex gap-2 items-center">
          <select name="segment" className="border border-line rounded-lg px-2 py-1.5 text-sm">
            <option value="all">All users</option><option value="seekers">Job seekers</option><option value="employers">Employers</option>
          </select>
          <button className="bg-indigo text-white rounded-lg px-4 py-1.5 text-sm font-semibold">Send broadcast</button>
        </div>
        <p className="text-[11px] text-muted">Creates an in-app notification for everyone in the segment; push is delivered where enabled.</p>
      </form>

      <section className="bg-surface border border-line rounded-2xl p-4">
        <h3 className="font-bold mb-3">History</h3>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase text-muted"><th className="p-2">When</th><th className="p-2">Title</th><th className="p-2">Segment</th><th className="p-2">Sent</th></tr></thead>
          <tbody>
            {history.map((b) => (
              <tr key={b.id} className="border-t border-line"><td className="p-2">{fmtDate(b.created_at)}</td><td className="p-2">{b.title}</td><td className="p-2">{b.segment}</td><td className="p-2">{b.sent_count}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
