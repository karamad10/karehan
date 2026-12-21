import { parseAppStatus } from "@talentsouq/shared";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fmtDate } from "@/lib/format";
import { History, Smartphone, Wrench } from "lucide-react";
import { EmptyState, Notice, Panel, Pill } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { saveAppVersions, saveMaintenance } from "./actions";

const NOTICES: Record<string, { tone: "ok" | "warn" | "danger"; text: string }> = {
  "maintenance-on": { tone: "warn", text: "Maintenance is ON. The app shows the maintenance page to everyone except admins." },
  "maintenance-off": { tone: "ok", text: "Maintenance is off. The app is open again." },
  "versions-saved": { tone: "ok", text: "App versions saved." },
  "confirm-required": { tone: "danger", text: "Nothing changed: tick the confirmation box first." },
  "invalid-version": { tone: "danger", text: "Nothing changed: versions must look like 1.2.3." },
  "min-above-latest": { tone: "danger", text: "Nothing changed: the minimum version can't be higher than the latest." },
  "invalid-maintenance": { tone: "danger", text: "Nothing changed: messages are limited to 300 characters." },
  "save-failed": { tone: "danger", text: "Saving failed. Try again, or check the database health above." },
};

type AuditRow = { id: number; key: string; new_value: unknown; changed_by: string | null; changed_at: string };

function describe(row: AuditRow): string {
  const v = (row.new_value ?? {}) as Record<string, unknown>;
  if (row.key === "maintenance") return v.enabled ? "Maintenance turned ON" : "Maintenance off";
  if (row.key === "app_versions") {
    return `iOS min ${v.min_ios} / latest ${v.latest_ios} · Android min ${v.min_android} / latest ${v.latest_android}`;
  }
  return row.key;
}

export async function AppSwitches({ notice }: { notice?: string }) {
  const db = supabaseAdmin();
  const [{ data: rows }, { data: auditRaw }] = await Promise.all([
    db.from("app_settings").select("key, value").in("key", ["maintenance", "app_versions"]),
    db
      .from("app_settings_audit")
      .select("id, key, new_value, changed_by, changed_at")
      .in("key", ["maintenance", "app_versions"])
      .order("changed_at", { ascending: false })
      .limit(10),
  ]);
  const byKey = Object.fromEntries((rows ?? []).map((r) => [r.key, r.value]));
  const status = parseAppStatus({ maintenance: byKey.maintenance, versions: byKey.app_versions, is_admin: true });
  const { maintenance, versions } = status;
  const audit = (auditRaw ?? []) as AuditRow[];

  const adminIds = [...new Set(audit.map((a) => a.changed_by).filter((id): id is string => Boolean(id)))];
  const { data: admins } = adminIds.length
    ? await db.from("profiles").select("id, email").in("id", adminIds)
    : { data: [] as { id: string; email: string }[] };
  const emailOf = new Map((admins ?? []).map((a) => [a.id, a.email]));

  const flash = notice ? NOTICES[notice] : undefined;

  return (
    <section id="app-switches" className="flex flex-col gap-4">
      {flash ? (
        <Notice tone={flash.tone}>
          <strong className="font-medium">{flash.tone === "danger" ? "Not saved. " : "Saved. "}</strong>
          {flash.text}
        </Notice>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel
          title="Maintenance mode"
          icon={Wrench}
          actions={<Pill tone={maintenance.enabled ? "warn" : "ok"}>{maintenance.enabled ? "ON" : "Off"}</Pill>}
        >
          <form action={saveMaintenance} className="space-y-3">
            <p className="text-sm text-muted">
              When on, every screen in the app is replaced by a &ldquo;we&rsquo;ll be right back&rdquo; page within about a minute.
              Admin accounts still get in. Leave the messages empty to use the standard text.
            </p>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Message (English)</span>
              <textarea name="message_en" rows={2} maxLength={300} defaultValue={maintenance.message_en} className="field resize-y" placeholder="e.g. Back at 10:00 Dubai time" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Message (Arabic)</span>
              <textarea name="message_ar" dir="rtl" rows={2} maxLength={300} defaultValue={maintenance.message_ar} className="field resize-y" />
            </label>
            {maintenance.enabled ? (
              <div className="flex flex-wrap gap-3">
                <SubmitButton name="enabled" value="off" pendingText="Turning off…" doneText={null}>Turn maintenance off</SubmitButton>
                <SubmitButton name="enabled" value="on" tone="secondary" pendingText="Saving…" doneText={null}>Update message</SubmitButton>
                <input type="hidden" name="confirm" value="yes" />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="confirm" value="yes" />
                  I understand this locks all users out of the app
                </label>
                <SubmitButton name="enabled" value="on" pendingText="Turning on…" doneText={null}>Turn maintenance on</SubmitButton>
              </div>
            )}
          </form>
        </Panel>

        <Panel title="App versions" icon={Smartphone}>
          <form action={saveAppVersions} className="space-y-3">
            <p className="text-sm text-muted">
              Below the <strong>minimum</strong>, the app is blocked with a link to the store. Below the <strong>latest</strong>, it shows a dismissible
              &ldquo;new version available&rdquo; banner. Only raise the minimum once the new build is live in that store.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ["min_ios", "iOS minimum", versions.min_ios],
                ["latest_ios", "iOS latest", versions.latest_ios],
                ["min_android", "Android minimum", versions.min_android],
                ["latest_android", "Android latest", versions.latest_android],
              ] as const).map(([name, label, value]) => (
                <label key={name} className="flex flex-col gap-1.5">
                  <span className="field-label">{label}</span>
                  <input name={name} required pattern="\d+(\.\d+){0,3}" defaultValue={value} className="field" />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="confirm" value="yes" />
                The new build is live in the stores
              </label>
              <SubmitButton pendingText="Saving…" doneText={null}>Save versions</SubmitButton>
            </div>
          </form>
        </Panel>
      </div>

      <Panel title="Switch history" icon={History} description="The last 10 changes">
        {audit.length === 0 ? (
          <EmptyState title="No changes yet" />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="admin-table min-w-[620px]">
              <thead><tr><th>When</th><th>Change</th><th>By</th></tr></thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.id}>
                    <td className="text-muted">{fmtDate(a.changed_at)}</td>
                    <td className="font-semibold">{describe(a)}</td>
                    <td className="text-muted">{a.changed_by ? emailOf.get(a.changed_by) ?? "admin" : "system"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </section>
  );
}
