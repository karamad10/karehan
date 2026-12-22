import Link from "next/link";
import { Download, History, Search } from "lucide-react";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/ui";
import { Pager, PAGE } from "@/components/Pager";
import { requireAdmin } from "@/lib/requireAdmin";
import { ACTION_LABEL, describeChange, loadActivity, type ActivityFilters } from "@/lib/activity";
import { fmtAgo } from "@/lib/format";

type Params = ActivityFilters & { page?: string };

const ROLE_TONE: Record<string, "info" | "warn" | "mut" | "ok"> = { system: "mut", service: "mut" };

function fmtWhen(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" });
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin("operations");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const { rows, count } = await loadActivity(sp, { from: (page - 1) * PAGE, to: page * PAGE - 1 });
  const filters = new URLSearchParams(Object.entries({ who: sp.who, action: sp.action, from: sp.from, to: sp.to }).filter(([, v]) => v) as [string, string][]);
  const filtered = filters.toString() !== "";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Behind the scenes"
        title="Activity"
        description="Who did what, and when: suspensions, verifications, hidden jobs, report decisions, settings, announcements and CV opens. Records can't be changed or deleted and are kept for 2 years."
      />

      <Panel
        title="Activity log"
        icon={History}
        description={`${count.toLocaleString()} record${count === 1 ? "" : "s"}${filtered ? " match" : ""}`}
        actions={
          <a href={`/activity/export${filtered ? `?${filters}` : ""}`} className="btn-secondary" download>
            <Download size={16} aria-hidden="true" /> Download CSV
          </a>
        }
        bodyClassName="p-0"
      >
        <form className="flex flex-wrap items-end gap-3 border-b border-lineSoft bg-paper/60 px-5 py-3" role="search">
          <label className="block">
            <span className="field-label">Who (email)</span>
            <input name="who" defaultValue={sp.who} placeholder="name@…" className="field w-56" />
          </label>
          <label className="block">
            <span className="field-label">What</span>
            <select name="action" defaultValue={sp.action ?? ""} className="field w-64">
              <option value="">Everything</option>
              {Object.entries(ACTION_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">From</span>
            <input type="date" name="from" defaultValue={sp.from} className="field" />
          </label>
          <label className="block">
            <span className="field-label">To</span>
            <input type="date" name="to" defaultValue={sp.to} className="field" />
          </label>
          <button className="btn-primary"><Search size={16} aria-hidden="true" /> Filter</button>
          {filtered ? <Link href="/activity" className="btn-ghost">Clear</Link> : null}
        </form>

        {rows.length === 0 ? (
          <div className="p-5"><EmptyState title="Nothing recorded here" icon={History}>{filtered ? "Try fewer filters." : "Admin and security actions will appear here."}</EmptyState></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table" data-testid="activity-table">
              <thead>
                <tr><th>When</th><th>Who</th><th>What</th><th>On</th><th>Change</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">
                      <div className="text-ink">{fmtWhen(r.at)}</div>
                      <div className="text-xs text-subtle">{fmtAgo(r.at)}</div>
                    </td>
                    <td>
                      <div className="text-ink">{r.actorEmail ?? (r.actor_id ? <span className="font-mono text-xs">{r.actor_id}</span> : "System")}</div>
                      <Pill tone={ROLE_TONE[r.actor_role] ?? (r.actor_role.startsWith("admin") ? "info" : "ok")}>{r.actor_role}</Pill>
                    </td>
                    <td className="text-ink">{ACTION_LABEL[r.action] ?? r.action}</td>
                    <td>
                      <div className="text-ink">{r.targetEmail ?? r.target_type}</div>
                      {r.target_id && !r.targetEmail ? <div className="font-mono text-xs text-subtle">{r.target_id}</div> : null}
                    </td>
                    <td className="max-w-[320px] text-sm text-muted">{describeChange(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-5 py-3">
          <Pager page={page} count={count} params={sp} base="/activity" />
        </div>
      </Panel>
    </div>
  );
}
