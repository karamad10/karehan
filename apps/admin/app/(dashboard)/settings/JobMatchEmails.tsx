import { COUNTRY_BY_CODE } from "@talentsouq/shared";
import { Panel } from "@/components/ui";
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
    <Panel title="Job alert emails" eyebrow={settings.enabled ? "Sending daily at 07:00 UAE" : "Switched off"}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-2 pr-4 font-medium">Week of</th>
              <th className="py-2 pr-4 text-right font-medium">Sent</th>
              <th className="py-2 pr-4 text-right font-medium">Opened</th>
              <th className="py-2 pr-4 text-right font-medium">Clicked</th>
              <th className="py-2 text-right font-medium">Applications</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.week} className="border-t border-line">
                <td className="py-2 pr-4 text-ink">{weekLabel(w.week)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{w.sent.toLocaleString()}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{w.opened.toLocaleString()} <span className="text-muted">{pct(w.opened, w.sent)}</span></td>
                <td className="py-2 pr-4 text-right tabular-nums">{w.clicked.toLocaleString()} <span className="text-muted">{pct(w.clicked, w.sent)}</span></td>
                <td className="py-2 text-right tabular-nums">{w.applications.toLocaleString()}</td>
              </tr>
            ))}
            <tr className="border-t border-line font-semibold text-ink">
              <td className="py-2 pr-4">{weeks.length} weeks</td>
              <td className="py-2 pr-4 text-right tabular-nums">{total.sent.toLocaleString()}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{pct(total.opened, total.sent)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{pct(total.clicked, total.sent)}</td>
              <td className="py-2 text-right tabular-nums">{total.applications.toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        Opened counts only people whose mail app loads images. Clicked is emails with at least one job opened. Applications are those made from a job opened in one of these emails.
      </p>

      <form action={setJobMatchEmailSettings} className="mt-4 flex flex-col gap-4 border-t border-line pt-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="font-semibold text-ink">Send job match emails</div>
            <p className="text-sm text-muted">Candidates get new jobs that fit their profile, daily or on Mondays. Do a test send before switching on.</p>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="radio" name="enabled" value="false" defaultChecked={!settings.enabled} className="accent-indigo" />
              Off
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="radio" name="enabled" value="true" defaultChecked={settings.enabled} className="accent-indigo" />
              On
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">
            Minimum match score
            <input type="number" name="min_score" min={0} max={100} step={1} defaultValue={settings.minScore} className="field w-28" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-ink">
            Jobs per email
            <input type="number" name="max_jobs" min={1} max={20} step={1} defaultValue={settings.maxJobs} className="field w-28" />
          </label>
          <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium text-ink">
            App Store link
            <input type="url" name="ios_store_url" placeholder="Empty: the website's download page" defaultValue={settings.iosStoreUrl ?? ""} className="field" />
          </label>
          <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium text-ink">
            Google Play link
            <input type="url" name="android_store_url" placeholder="Empty: the website's download page" defaultValue={settings.androidStoreUrl ?? ""} className="field" />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium text-ink">
          Countries candidates can choose
          <input
            type="text"
            name="countries"
            defaultValue={settings.countries.join(", ")}
            placeholder={DEFAULT_JOB_MATCH_COUNTRIES.join(", ")}
            className="field"
          />
          <span className="text-xs font-normal text-muted">
            Two-letter country codes, separated by commas (AE United Arab Emirates, SA Saudi Arabia, EG Egypt…). &quot;Anywhere&quot; is always offered. Now:{" "}
            {settings.countries.map((c) => COUNTRY_BY_CODE[c]?.en ?? c).join(", ")}.
          </span>
        </label>
        <div>
          <button className="btn-primary" type="submit">Save</button>
        </div>
      </form>
    </Panel>
  );
}
