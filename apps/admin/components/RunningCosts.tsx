import { Panel, Pill } from "@/components/ui";
import { PRICES_CHECKED, RUNNING_COSTS, costTotals, shown, spentOn, usd, type CostLine, type CostStatus } from "@/lib/running-costs";

const STATUS: Record<CostStatus, { label: string; tone: "warn" | "ok" | "info" | "mut" }> = {
  paid: { label: "Paid plan", tone: "ok" },
  free: { label: "Free", tone: "mut" },
  once: { label: "One-off / yearly", tone: "mut" },
  usage: { label: "Pay per use", tone: "info" },
};

const fmtSince = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "Today" for the panel, outside the component so rendering stays pure. */
const today = () => new Date();

function spentCell(line: CostLine, asOf: Date) {
  if (line.uncounted) return <span className="text-muted">Not counted</span>;
  const spent = spentOn(line, asOf);
  if (!spent) return <span className="text-muted">—</span>;
  return (
    <span className="tabular-nums">
      {line.estimate ? "≈ " : ""}
      {usd(shown(spent))}
    </span>
  );
}

/** The services TalentSouq pays for: plan, monthly cost and spend so far. Data in lib/running-costs.ts. */
export function RunningCosts() {
  const asOf = today();
  const totals = costTotals(asOf);
  return (
    <Panel title="Running costs" eyebrow={`USD · plans checked ${PRICES_CHECKED}`}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-paper/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Per month now</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{usd(shown(totals.monthly))}<span className="text-sm font-medium text-muted"> /month</span></div>
          <div className="mt-1 text-xs text-muted">+ pay-per-use: {totals.usageBased.map((l) => l.service).join(", ")}</div>
        </div>
        <div className="rounded-lg border border-line bg-paper/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Per year at this rate</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{usd(shown(totals.monthly * 12))}<span className="text-sm font-medium text-muted"> /year</span></div>
        </div>
        <div className="rounded-lg border border-line bg-paper/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Spent so far</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{usd(shown(totals.spent))}</div>
          {totals.uncounted.length || totals.estimated.length ? (
            <div className="mt-1 text-xs text-muted">
              {[
                totals.uncounted.length ? `Not counted: ${totals.uncounted.map((l) => l.service).join(", ")}` : "",
                totals.estimated.length ? `Estimated start: ${totals.estimated.map((l) => l.service).join(", ")}` : "",
              ].filter(Boolean).join(" · ")}
            </div>
          ) : (
            <div className="mt-1 text-xs text-muted">Since the project started, 3 Jun 2026</div>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-line">
        <table className="admin-table">
          <thead>
            <tr><th>Service</th><th>What it does &amp; how we use it</th><th>Plan</th><th>Per month</th><th>Since</th><th>Spent so far</th><th>Status</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {RUNNING_COSTS.map((line) => (
              <tr key={line.service}>
                <td className="align-top">
                  <div className="font-semibold text-indigo">{line.service}</div>
                  <div className="text-xs text-muted">{line.role}</div>
                </td>
                <td className="align-top min-w-80 text-xs leading-relaxed">{line.howWeUse}</td>
                <td className="align-top whitespace-nowrap font-medium">{line.plan}</td>
                <td className="align-top whitespace-nowrap tabular-nums">
                  {line.monthly ? usd(shown(line.monthly)) : line.status === "usage" ? <span className="text-muted">per use</span> : <span className="text-muted">—</span>}
                </td>
                <td className="align-top whitespace-nowrap text-xs text-muted">
                  {line.since ? `${line.estimate ? "≈ " : ""}${fmtSince(line.since)}` : "—"}
                </td>
                <td className="align-top whitespace-nowrap">{spentCell(line, asOf)}</td>
                <td className="align-top"><Pill tone={STATUS[line.status].tone}>{STATUS[line.status].label}</Pill></td>
                <td className="align-top min-w-64 text-xs text-muted">{line.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Monthly plans count by the day from their start date; yearly fees are shown per month. ≈ marks an estimated start date. To change a line, edit <code>apps/admin/lib/running-costs.ts</code>.
      </p>
    </Panel>
  );
}
