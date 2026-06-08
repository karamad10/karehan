import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { Pill } from "@/components/ui";
import { Pager, PAGE } from "@/components/Pager";
import { setUserStatus } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";

type UserRow = {
  id: string;
  full_name: string | null;
  email: string;
  role: string;
  status: string;
};

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from("profiles").select("id, full_name, email, role, status", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.q) {
    const safe = sp.q.replace(/[%,()*.]/g, "");
    if (safe) q = q.or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%`);
  }
  if (sp.role) q = q.eq("role", sp.role);
  if (sp.status) q = q.eq("status", sp.status);
  q = q.range((page - 1) * PAGE, page * PAGE - 1);
  const { data: rawRows, count } = await q;
  const rows = (rawRows ?? []) as UserRow[];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Users</h1>
      <form className="flex gap-2 flex-wrap">
        <input name="q" defaultValue={sp.q} placeholder="Search name or email" className="border border-line rounded-lg px-3 py-1.5 text-sm" />
        <select name="role" defaultValue={sp.role ?? ""} className="border border-line rounded-lg px-2 py-1.5 text-sm">
          <option value="">All roles</option><option value="job_seeker">Seeker</option><option value="employer">Employer</option><option value="admin">Admin</option>
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="border border-line rounded-lg px-2 py-1.5 text-sm">
          <option value="">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
        <button className="bg-indigo text-white rounded-lg px-3 py-1.5 text-sm">Filter</button>
      </form>
      <div className="bg-surface border border-line rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase text-muted"><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3"></th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-t border-line">
                <td className="p-3">{u.full_name ?? "—"}</td>
                <td className="p-3">{u.email}</td>
                <td className="p-3">{u.role}</td>
                <td className="p-3"><Pill tone={u.status === "suspended" ? "danger" : "ok"}>{u.status}</Pill></td>
                <td className="p-3 text-right">
                  <form action={setUserStatus}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="status" value={u.status === "suspended" ? "active" : "suspended"} />
                    <button className={u.status === "suspended" ? "text-indigo font-semibold text-xs" : "text-danger font-semibold text-xs"}>
                      {u.status === "suspended" ? "Reactivate" : "Suspend"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} count={count ?? 0} params={sp} base="/users" />
    </div>
  );
}
