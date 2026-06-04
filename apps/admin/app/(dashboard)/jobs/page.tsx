import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { Pill } from "@/components/ui";
import { Pager, PAGE } from "@/components/Pager";
import { setJobHidden, setJobStatus } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";

type JobRow = {
  id: string;
  title: string;
  status: string;
  is_featured: boolean;
  hidden_by_admin: boolean;
  employer_id: string;
  created_at: string;
};

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; featured?: string; hidden?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from("jobs").select("id, title, status, is_featured, hidden_by_admin, employer_id, created_at", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.q) q = q.ilike("title", `%${sp.q}%`);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.featured === "true") q = q.eq("is_featured", true);
  if (sp.hidden === "true") q = q.eq("hidden_by_admin", true);
  q = q.range((page - 1) * PAGE, page * PAGE - 1);
  const { data: rawRows, count } = await q;
  const rows = (rawRows ?? []) as JobRow[];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Jobs</h1>
      <form className="flex gap-2 flex-wrap">
        <input name="q" defaultValue={sp.q} placeholder="Search title" className="border border-line rounded-lg px-3 py-1.5 text-sm" />
        <select name="status" defaultValue={sp.status ?? ""} className="border border-line rounded-lg px-2 py-1.5 text-sm">
          <option value="">Any status</option><option value="active">Active</option><option value="paused">Paused</option><option value="closed">Closed</option>
        </select>
        <select name="featured" defaultValue={sp.featured ?? ""} className="border border-line rounded-lg px-2 py-1.5 text-sm"><option value="">Featured: any</option><option value="true">Featured only</option></select>
        <select name="hidden" defaultValue={sp.hidden ?? ""} className="border border-line rounded-lg px-2 py-1.5 text-sm"><option value="">Hidden: any</option><option value="true">Hidden only</option></select>
        <button className="bg-indigo text-white rounded-lg px-3 py-1.5 text-sm">Filter</button>
      </form>
      <div className="bg-surface border border-line rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase text-muted"><th className="p-3">Title</th><th className="p-3">Status</th><th className="p-3">Flags</th><th className="p-3"></th></tr></thead>
          <tbody>
            {rows.map((j) => (
              <tr key={j.id} className="border-t border-line">
                <td className="p-3">{j.title}</td>
                <td className="p-3"><Pill tone={j.status === "active" ? "ok" : "mut"}>{j.status}</Pill></td>
                <td className="p-3 space-x-1">{j.is_featured ? <Pill tone="warn">featured</Pill> : null}{j.hidden_by_admin ? <Pill tone="danger">hidden</Pill> : null}</td>
                <td className="p-3 text-right space-x-3">
                  <form action={setJobHidden} className="inline">
                    <input type="hidden" name="id" value={j.id} /><input type="hidden" name="hidden" value={(!j.hidden_by_admin).toString()} />
                    <button className="text-danger font-semibold text-xs">{j.hidden_by_admin ? "Unhide" : "Hide"}</button>
                  </form>
                  <form action={setJobStatus} className="inline">
                    <input type="hidden" name="id" value={j.id} /><input type="hidden" name="status" value={j.status === "closed" ? "active" : "closed"} />
                    <button className="text-indigo font-semibold text-xs">{j.status === "closed" ? "Reopen" : "Close"}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} count={count ?? 0} params={sp} base="/jobs" />
    </div>
  );
}
