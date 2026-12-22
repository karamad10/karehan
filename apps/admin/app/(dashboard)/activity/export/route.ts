import { requireAdmin } from "@/lib/requireAdmin";
import { ACTION_LABEL, describeChange, loadActivity } from "@/lib/activity";

const MAX_ROWS = 10_000;

function csvCell(v: unknown) {
  const s = v == null ? "" : String(v);
  // Quote everything; a leading = + - @ would make spreadsheets run it as a formula.
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
}

/** The Activity log as CSV, with the same filters as the page (B3). */
export async function GET(req: Request) {
  await requireAdmin("operations");
  const p = new URL(req.url).searchParams;
  const { rows } = await loadActivity(
    { who: p.get("who") ?? undefined, action: p.get("action") ?? undefined, from: p.get("from") ?? undefined, to: p.get("to") ?? undefined },
    { from: 0, to: MAX_ROWS - 1 },
  );
  const header = ["when_utc", "who_email", "who_id", "who_role", "action", "action_label", "target_type", "target_id", "target_email", "change", "ip", "device"];
  const lines = [header.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [r.at, r.actorEmail, r.actor_id, r.actor_role, r.action, ACTION_LABEL[r.action] ?? r.action, r.target_type, r.target_id, r.targetEmail, describeChange(r), r.ip, r.user_agent]
        .map(csvCell)
        .join(","),
    );
  }
  const day = new Date().toISOString().slice(0, 10);
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="talentsouq-activity-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
