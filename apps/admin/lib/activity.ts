import "server-only";
import { supabaseAdmin } from "./supabaseAdmin";

/** One audit-log row with the people it mentions resolved to emails (B3). */
export type ActivityRow = {
  id: number;
  at: string;
  actor_id: string | null;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  user_agent: string | null;
  actorEmail: string | null;
  targetEmail: string | null;
};

export type ActivityFilters = { who?: string; action?: string; from?: string; to?: string };

/** Plain-English names for the actions, in the order the filter lists them. */
export const ACTION_LABEL: Record<string, string> = {
  "user.suspended": "Suspended an account",
  "user.reactivated": "Reactivated an account",
  "user.role_changed": "Changed an account type",
  "admin.role_changed": "Changed an admin role",
  "user.demo_flag_changed": "Changed the demo flag",
  "account.deleted": "Account deleted",
  "employer.verified": "Verified an employer",
  "employer.unverified": "Removed employer verification",
  "employer.email_domain_verification_changed": "Changed email-domain verification",
  "job.hidden": "Hid a job",
  "job.unhidden": "Showed a hidden job",
  "job.status_changed": "Changed a job's status",
  "job.deleted": "Deleted a job",
  "report.actioned": "Acted on a report",
  "report.dismissed": "Dismissed a report",
  "setting.changed": "Changed an app setting",
  "broadcast.sent": "Sent an announcement",
  "test_data.purged": "Deleted test data",
  "cv.opened": "Opened a CV",
};

const USER_TARGETS = new Set(["user", "employer", "candidate"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Filtered rows, newest first. `who` matches the actor's email (part of it);
 * dates are whole days in Dubai time.
 */
export async function loadActivity(f: ActivityFilters, range: { from: number; to: number }) {
  const db = supabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = db.from("audit_log").select("*", { count: "exact" }).order("at", { ascending: false }).order("id", { ascending: false });
  if (f.action && f.action in ACTION_LABEL) q = q.eq("action", f.action);
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) q = q.gte("at", `${f.from}T00:00:00+04:00`);
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) q = q.lte("at", `${f.to}T23:59:59.999+04:00`);
  if (f.who?.trim()) {
    const term = f.who.trim().replace(/[%,()*"\\]/g, "");
    const { data: people } = await db.from("profiles").select("id").ilike("email", `%${term}%`).limit(50);
    const ids = (people ?? []).map((p) => p.id);
    if (ids.length === 0) return { rows: [] as ActivityRow[], count: 0 };
    q = q.in("actor_id", ids);
  }
  const { data, count, error } = await q.range(range.from, range.to);
  if (error) throw new Error(error.message);
  const raw = (data ?? []) as Omit<ActivityRow, "actorEmail" | "targetEmail">[];

  const ids = new Set<string>();
  for (const r of raw) {
    if (r.actor_id) ids.add(r.actor_id);
    if (r.target_id && USER_TARGETS.has(r.target_type) && UUID.test(r.target_id)) ids.add(r.target_id);
  }
  const emails = new Map<string, string>();
  if (ids.size > 0) {
    const { data: people } = await db.from("profiles").select("id, email").in("id", [...ids]);
    for (const p of people ?? []) emails.set(p.id, p.email);
  }
  const rows: ActivityRow[] = raw.map((r) => ({
    ...r,
    actorEmail: r.actor_id ? emails.get(r.actor_id) ?? null : null,
    targetEmail: r.target_id && USER_TARGETS.has(r.target_type) ? emails.get(r.target_id) ?? null : null,
  }));
  return { rows, count: (count as number | null) ?? 0 };
}

export function describeChange(r: Pick<ActivityRow, "before" | "after">) {
  const fmt = (o: Record<string, unknown> | null) =>
    o ? Object.entries(o).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(", ") : "";
  const b = fmt(r.before);
  const a = fmt(r.after);
  return b && a ? `${b} → ${a}` : a || b;
}
