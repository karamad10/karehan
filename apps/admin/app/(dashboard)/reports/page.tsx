import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, KpiCard, PageHeader, Panel, Pill } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { dismissReport, removeContent, suspendUser } from "./actions";

type Report = {
  id: string;
  reporter_id: string;
  target_type: "post" | "message" | "thread" | "profile" | "job";
  target_id: string;
  target_user_id: string | null;
  reason: string;
  details: string | null;
  status: "open" | "actioned" | "dismissed";
  admin_note: string | null;
  created_at: string;
};

/** One reported thing, with every report filed against it. */
type Group = { key: string; type: Report["target_type"]; id: string; userId: string | null; reports: Report[]; oldest: string };

const TYPE_LABEL: Record<Report["target_type"], string> = {
  post: "Post",
  message: "Message",
  thread: "Conversation",
  profile: "Profile",
  job: "Job",
};

const hoursSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / 36e5;
const dayAgoISO = () => new Date(Date.now() - 24 * 36e5).toISOString();

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = sp.status === "actioned" || sp.status === "dismissed" ? sp.status : "open";
  const db = supabaseAdmin();

  const [{ data: raw }, openCount, overdueCount, actionedCount] = await Promise.all([
    db.from("content_reports").select("*").eq("status", status).order("created_at", { ascending: true }).limit(300),
    db.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    db
      .from("content_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open")
      .lt("created_at", dayAgoISO()),
    db.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "actioned"),
  ]);
  const reports = (raw ?? []) as Report[];

  const groups = new Map<string, Group>();
  for (const r of reports) {
    const key = `${r.target_type}:${r.target_id}`;
    const g = groups.get(key) ?? { key, type: r.target_type, id: r.target_id, userId: r.target_user_id, reports: [], oldest: r.created_at };
    g.reports.push(r);
    groups.set(key, g);
  }
  const list = [...groups.values()];

  // What each reported thing says, and who everyone is.
  const ids = (type: Report["target_type"]) => list.filter((g) => g.type === type).map((g) => g.id);
  const people = [...new Set(reports.flatMap((r) => [r.reporter_id, r.target_user_id]).filter(Boolean) as string[])];
  const [posts, messages, jobs, profiles] = await Promise.all([
    ids("post").length ? db.from("posts").select("id, body, hidden_by_admin").in("id", ids("post")) : { data: [] },
    ids("message").length ? db.from("messages").select("id, body").in("id", ids("message")) : { data: [] },
    ids("job").length ? db.from("jobs").select("id, title, hidden_by_admin").in("id", ids("job")) : { data: [] },
    people.length ? db.from("profiles").select("id, full_name, role, status").in("id", people) : { data: [] },
  ]);
  const preview = new Map<string, { text: string; hidden?: boolean }>();
  for (const p of (posts.data ?? []) as { id: string; body: string; hidden_by_admin: boolean }[]) preview.set(`post:${p.id}`, { text: p.body, hidden: p.hidden_by_admin });
  for (const m of (messages.data ?? []) as { id: string; body: string }[]) preview.set(`message:${m.id}`, { text: m.body });
  for (const j of (jobs.data ?? []) as { id: string; title: string; hidden_by_admin: boolean }[]) preview.set(`job:${j.id}`, { text: j.title, hidden: j.hidden_by_admin });
  const who = new Map(
    ((profiles.data ?? []) as { id: string; full_name: string | null; role: string; status: string }[]).map((p) => [p.id, p]),
  );
  const name = (id: string | null) => {
    if (!id) return "Unknown";
    const p = who.get(id);
    return p ? p.full_name || p.id.slice(0, 8) : "Deleted user";
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Trust & safety"
        title="Reports"
        description="Posts, messages, profiles and jobs people reported from the app. Act on every report within 24 hours: remove the content, suspend the user, or dismiss it."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard label="Open" value={(openCount.count ?? 0).toLocaleString()} sub="Waiting for review" tone={(openCount.count ?? 0) > 0 ? "ochre" : "default"} />
        <KpiCard label="Over 24 hours" value={(overdueCount.count ?? 0).toLocaleString()} sub="Act on these first" tone={(overdueCount.count ?? 0) > 0 ? "danger" : "default"} />
        <KpiCard label="Actioned" value={(actionedCount.count ?? 0).toLocaleString()} sub="Content removed or user suspended" tone="emerald" />
      </div>

      <Panel title={status === "open" ? "Open reports" : status === "actioned" ? "Actioned" : "Dismissed"} eyebrow={`${list.length} item${list.length === 1 ? "" : "s"}`}>
        <div className="mb-4 flex gap-2">
          {(["open", "actioned", "dismissed"] as const).map((s) => (
            <Link key={s} href={s === "open" ? "/reports" : `/reports?status=${s}`} className={s === status ? "btn-primary" : "btn-secondary"}>
              {s[0].toUpperCase() + s.slice(1)}
            </Link>
          ))}
        </div>

        {list.length === 0 ? <EmptyState title={status === "open" ? "Nothing to review" : "None yet"} /> : null}
        <div className="space-y-3">
          {list.map((g) => {
            const p = preview.get(g.key);
            const owner = g.userId ? who.get(g.userId) : undefined;
            const overdue = status === "open" && hoursSince(g.oldest) > 24;
            const canRemove = g.type === "post" || g.type === "job" || g.type === "message";
            const hidden = { type: g.type, id: g.id, user: g.userId ?? "" };
            return (
              <div key={g.key} className="rounded-lg border border-line p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone="info">{TYPE_LABEL[g.type]}</Pill>
                  <Pill tone="warn">{`${g.reports.length} report${g.reports.length === 1 ? "" : "s"}`}</Pill>
                  {overdue ? <Pill tone="danger">over 24 h</Pill> : null}
                  {p?.hidden ? <Pill tone="mut">hidden</Pill> : null}
                  {owner?.status === "suspended" ? <Pill tone="danger">user suspended</Pill> : null}
                  <span className="text-xs text-muted">First reported {fmtDate(g.oldest)}</span>
                </div>
                <div className="mt-2 text-sm">
                  <span className="text-muted">By </span>
                  <span className="font-semibold">{name(g.userId)}</span>
                  {owner ? <span className="text-muted">{` · ${owner.role.replace("_", " ")}`}</span> : null}
                </div>
                {p ? (
                  <blockquote className="mt-2 whitespace-pre-wrap rounded-md bg-paper p-3 text-sm">{p.text}</blockquote>
                ) : g.type === "message" || g.type === "post" ? (
                  <p className="mt-2 text-sm text-muted">Already deleted.</p>
                ) : null}
                <ul className="mt-3 space-y-1 text-sm">
                  {g.reports.map((r) => (
                    <li key={r.id}>
                      <span className="font-semibold">{r.reason}</span>
                      <span className="text-muted">{` from ${name(r.reporter_id)} · ${fmtDate(r.created_at)}`}</span>
                      {r.details ? <span>{` — ${r.details}`}</span> : null}
                      {r.admin_note && status !== "open" ? <span className="text-muted">{` (${r.admin_note})`}</span> : null}
                    </li>
                  ))}
                </ul>
                {status === "open" ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canRemove ? (
                      <form action={removeContent}>
                        <Fields {...hidden} />
                        <button className="btn-danger">{g.type === "message" ? "Delete message" : `Hide ${TYPE_LABEL[g.type].toLowerCase()}`}</button>
                      </form>
                    ) : null}
                    {g.userId && owner?.status !== "suspended" ? (
                      <form action={suspendUser}>
                        <Fields {...hidden} />
                        <button className="btn-danger">Suspend user</button>
                      </form>
                    ) : null}
                    <form action={dismissReport}>
                      <Fields {...hidden} />
                      <button className="btn-secondary min-h-9 px-3 py-1.5 text-xs">Dismiss</button>
                    </form>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

function Fields({ type, id, user }: { type: string; id: string; user: string }) {
  return (
    <>
      <input type="hidden" name="target_type" value={type} />
      <input type="hidden" name="target_id" value={id} />
      <input type="hidden" name="target_user_id" value={user} />
    </>
  );
}
