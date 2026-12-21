import { CheckCircle2, Clock, Flag, TriangleAlert } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, Notice, PageHeader, Pill } from "@/components/ui";
import { FilterTabs } from "@/components/FilterTabs";
import { SubmitButton } from "@/components/SubmitButton";
import { fmtAgo, fmtDateTime, ROLE_LABEL } from "@/lib/format";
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

  const [{ data: raw }, openCount, overdueCount, actionedCount, dismissedCount] = await Promise.all([
    db.from("content_reports").select("*").eq("status", status).order("created_at", { ascending: true }).limit(300),
    db.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    db
      .from("content_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "open")
      .lt("created_at", dayAgoISO()),
    db.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "actioned"),
    db.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "dismissed"),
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

  const overdue = overdueCount.count ?? 0;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Day to day"
        title="Reports"
        description="Posts, messages, profiles and jobs that people reported in the app. For each one: hide or delete it, suspend the person, or dismiss the report if it's fine."
      />

      {status === "open" && overdue > 0 ? (
        <Notice tone="danger" icon={TriangleAlert}>
          <strong className="font-medium">{overdue} report{overdue === 1 ? " has" : "s have"} waited more than 24 hours.</strong> The app stores expect us to act within a day, so please start with the ones marked &ldquo;over 24 hours&rdquo;.
        </Notice>
      ) : null}

      <FilterTabs
        label="Show"
        tabs={[
          { href: "/reports", label: "Waiting", count: openCount.count ?? 0, active: status === "open" },
          { href: "/reports?status=actioned", label: "Acted on", count: actionedCount.count ?? 0, active: status === "actioned" },
          { href: "/reports?status=dismissed", label: "Dismissed", count: dismissedCount.count ?? 0, active: status === "dismissed" },
        ]}
      />

      {list.length === 0 ? (
        <div className="rounded-md bg-surface p-5 shadow-card">
          <EmptyState title={status === "open" ? "Nothing to review" : "None yet"} icon={status === "open" ? CheckCircle2 : Flag}>
            {status === "open" ? "When someone reports something in the app, it shows up here." : null}
          </EmptyState>
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        {list.map((g) => {
          const p = preview.get(g.key);
          const owner = g.userId ? who.get(g.userId) : undefined;
          const late = status === "open" && hoursSince(g.oldest) > 24;
          const canRemove = g.type === "post" || g.type === "job" || g.type === "message";
          const hidden = { type: g.type, id: g.id, user: g.userId ?? "" };
          return (
            <article key={g.key} className={`rounded-md bg-surface p-5 shadow-card ${late ? "ring-1 ring-danger/40" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="info">{TYPE_LABEL[g.type]}</Pill>
                <span className="text-sm font-medium">{`Reported ${g.reports.length} time${g.reports.length === 1 ? "" : "s"}`}</span>
                {late ? <Pill tone="danger">over 24 hours</Pill> : null}
                {p?.hidden ? <Pill tone="mut">already hidden</Pill> : null}
                {owner?.status === "suspended" ? <Pill tone="danger">person suspended</Pill> : null}
                <span className="ml-auto inline-flex items-center gap-1 text-sm text-muted"><Clock size={14} aria-hidden="true" />first reported {fmtAgo(g.oldest)}</span>
              </div>
              <div className="mt-3 text-sm">
                <span className="text-muted">Written by </span>
                <span className="font-medium">{name(g.userId)}</span>
                {owner ? <span className="text-muted">{` · ${ROLE_LABEL[owner.role] ?? owner.role}`}</span> : null}
              </div>
              {p ? (
                <blockquote className="mt-2 whitespace-pre-wrap rounded-md border-l-2 border-accent bg-paper p-3 text-[15px]">{p.text}</blockquote>
              ) : g.type === "message" || g.type === "post" ? (
                <p className="mt-2 text-sm text-muted">Already deleted.</p>
              ) : null}
              <div className="mt-3 text-sm text-muted">Why people reported it:</div>
              <ul className="mt-1 space-y-1 text-sm">
                {g.reports.map((r) => (
                  <li key={r.id}>
                    <span className="font-medium">{r.reason}</span>
                    <span className="text-muted">{` · ${name(r.reporter_id)} · ${fmtDateTime(r.created_at)}`}</span>
                    {r.details ? <span>{` — “${r.details}”`}</span> : null}
                    {r.admin_note && status !== "open" ? <span className="text-muted">{` (${r.admin_note})`}</span> : null}
                  </li>
                ))}
              </ul>
              {status === "open" ? (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-lineSoft pt-4">
                  {canRemove ? (
                    <form action={removeContent}>
                      <Fields {...hidden} />
                      <SubmitButton tone="danger" pendingText="Removing…" doneText={null} confirm={g.type === "message" ? "Delete this message for everyone? This can't be undone." : `Hide this ${TYPE_LABEL[g.type].toLowerCase()} from the app?`}>
                        {g.type === "message" ? "Delete message" : `Hide ${TYPE_LABEL[g.type].toLowerCase()}`}
                      </SubmitButton>
                    </form>
                  ) : null}
                  {g.userId && owner?.status !== "suspended" ? (
                    <form action={suspendUser}>
                      <Fields {...hidden} />
                      <SubmitButton tone="danger" pendingText="Suspending…" doneText={null} confirm={`Suspend ${name(g.userId)}? They won't be able to use the app until someone reactivates them on the People page.`}>
                        Suspend person
                      </SubmitButton>
                    </form>
                  ) : null}
                  <form action={dismissReport}>
                    <Fields {...hidden} />
                    <SubmitButton tone="secondary" pendingText="Dismissing…" doneText={null}>It&rsquo;s fine, dismiss</SubmitButton>
                  </form>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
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
