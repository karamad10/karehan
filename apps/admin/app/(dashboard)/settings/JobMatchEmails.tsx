import { COUNTRY_BY_CODE } from "@talentsouq/shared";
import { Mail } from "lucide-react";
import { Panel, Pill } from "@/components/ui";
import { Segmented } from "@/components/Segmented";
import { SubmitButton } from "@/components/SubmitButton";
import { setJobMatchEmailSettings } from "./actions";
import { DEFAULT_JOB_MATCH_COUNTRIES } from "./jobMatchDefaults";

export type JobMatchEmailSettings = {
  enabled: boolean;
  minScore: number;
  maxJobs: number;
  iosStoreUrl: string | null;
  androidStoreUrl: string | null;
  /** Countries candidates can pick as preferred locations (ISO codes). */
  countries: string[];
};

export type JobMatchEmailWeek = { week: string; sent: number; opened: number; clicked: number; applications: number };

export const JOB_MATCH_SETTING_KEYS = [
  "job_match_email_enabled",
  "job_match_min_score",
  "job_match_max_jobs",
  "ios_store_url",
  "android_store_url",
  "job_match_countries",
] as const;

export function jobMatchSettingsFrom(map: Record<string, unknown>): JobMatchEmailSettings {
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  return {
    enabled: map.job_match_email_enabled === true,
    minScore: num(map.job_match_min_score, 60),
    maxJobs: num(map.job_match_max_jobs, 10),
    iosStoreUrl: str(map.ios_store_url),
    androidStoreUrl: str(map.android_store_url),
    countries: Array.isArray(map.job_match_countries) && map.job_match_countries.length
      ? map.job_match_countries.filter((c): c is string => typeof c === "string")
      : DEFAULT_JOB_MATCH_COUNTRIES,
  };
}

// Some but under 1% reads as "<1%", not "0%" (which says none).
const pct = (n: number, of: number) => {
  if (of <= 0) return "—";
  const p = (n / of) * 100;
  return n > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
};
const weekLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Job alert emails by week (from job_match_email_stats) and their settings. */
export function JobMatchEmails({ weeks, settings }: { weeks: JobMatchEmailWeek[]; settings: JobMatchEmailSettings }) {
  const total = weeks.reduce(
    (a, w) => ({ sent: a.sent + w.sent, opened: a.opened + w.opened, clicked: a.clicked + w.clicked, applications: a.applications + w.applications }),
    { sent: 0, opened: 0, clicked: 0, applications: 0 },
  );
  return (
    <Panel
      title="Job match emails"
      icon={Mail}
      description="Emails that send candidates new jobs that fit their profile."
      actions={<Pill tone={settings.enabled ? "ok" : "mut"}>{settings.enabled ? "Sending daily at 07:00 UAE" : "Switched off"}</Pill>}
    >
      <form action={setJobMatchEmailSettings} className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="font-medium text-ink">Send job match emails</div>
            <p className="text-sm text-muted">Candidates get new jobs that fit their profile, daily or on Mondays. Do a test send before switching on.</p>
          </div>
          <Segmented
            name="enabled"
            label="Send job match emails"
            defaultValue={settings.enabled ? "true" : "false"}
            options={[{ value: "false", label: "Off" }, { value: "true", label: "On" }]}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Lowest match score to include</span>
            <input type="number" name="min_score" min={0} max={100} step={1} defaultValue={settings.minScore} className="field" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Jobs per email</span>
            <input type="number" name="max_jobs" min={1} max={20} step={1} defaultValue={settings.maxJobs} className="field" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="field-label">App Store link</span>
            <input type="url" name="ios_store_url" placeholder="Empty: the website's download page" defaultValue={settings.iosStoreUrl ?? ""} className="field" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Google Play link</span>
            <input type="url" name="android_store_url" placeholder="Empty: the website's download page" defaultValue={settings.androidStoreUrl ?? ""} className="field" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="field-label">Countries candidates can choose</span>
          <input
            type="text"
            name="countries"
            defaultValue={settings.countries.join(", ")}
            placeholder={DEFAULT_JOB_MATCH_COUNTRIES.join(", ")}
            className="field"
          />
          <span className="field-hint">
            Two-letter country codes, separated by commas (AE United Arab Emirates, SA Saudi Arabia, EG Egypt…). &quot;Anywhere&quot; is always offered. Now:{" "}
            {settings.countries.map((c) => COUNTRY_BY_CODE[c]?.en ?? c).join(", ")}.
          </span>
        </label>
        <div>
          <SubmitButton pendingText="Saving…" doneText="Saved">Save email settings</SubmitButton>
        </div>
      </form>

      <h3 className="mb-2 mt-8 font-display text-base text-ink">Results by week</h3>
      <div className="overflow-x-auto">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Week of</th>
              <th className="text-right">Sent</th>
              <th className="text-right">Opened</th>
              <th className="text-right">Clicked</th>
              <th className="text-right">Applications</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week}>
                <td>{weekLabel(w.week)}</td>
                <td className="tabular text-right">{w.sent.toLocaleString()}</td>
                <td className="tabular text-right">{w.opened.toLocaleString()} <span className="text-muted">{pct(w.opened, w.sent)}</span></td>
                <td className="tabular text-right">{w.clicked.toLocaleString()} <span className="text-muted">{pct(w.clicked, w.sent)}</span></td>
                <td className="tabular text-right">{w.applications.toLocaleString()}</td>
              </tr>
            ))}
            <tr className="font-medium">
              <td>All {weeks.length} weeks</td>
              <td className="tabular text-right">{total.sent.toLocaleString()}</td>
              <td className="tabular text-right">{pct(total.opened, total.sent)}</td>
              <td className="tabular text-right">{pct(total.clicked, total.sent)}</td>
              <td className="tabular text-right">{total.applications.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="field-hint mt-2">
        Opened counts only people whose mail app loads images. Clicked is emails with at least one job opened. Applications are those made from a job opened in one of these emails.
      </p>

    </Panel>
  );
}
