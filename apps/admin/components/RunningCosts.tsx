import { Panel, Pill } from "@/components/ui";
import { PRICES_CHECKED, RUNNING_COSTS, costTotals, usd, type CostStatus } from "@/lib/running-costs";

const STATUS: Record<CostStatus, { label: string; tone: "warn" | "ok" | "info" | "mut" }> = {
  upgrade: { label: "Upgrade before launch", tone: "warn" },
  ok: { label: "Fine as is", tone: "ok" },
  paid: { label: "Paid", tone: "mut" },
  usage: { label: "Pay per use", tone: "info" },
};

/** The services TalentSouq pays for: today, at launch, and what to upgrade. Data in lib/running-costs.ts. */
export function RunningCosts() {
  const totals = costTotals();
  return (
    <Panel title="Running costs" eyebrow={`Monthly, USD · list prices checked ${PRICES_CHECKED}`}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-paper/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Today</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{usd(totals.now)}<span className="text-sm font-medium text-muted"> /month</span></div>
        </div>
        <div className="rounded-lg border border-line bg-paper/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">At launch</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{usd(totals.launch)}<span className="text-sm font-medium text-muted"> /month</span></div>
          <div className="mt-1 text-xs text-muted">+ pay-per-use: {totals.usageBased.map((l) => l.service).join(", ")}</div>
        </div>
        <div className="rounded-lg border border-line bg-paper/40 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">To upgrade before launch</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">+{usd(totals.increase)}<span className="text-sm font-medium text-muted"> /month</span></div>
          <div className="mt-1 text-xs text-muted">{totals.toUpgrade.map((l) => `${l.service} ${l.launch.plan.split(" (")[0]}`).join(" · ")}</div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-line">
        <table className="admin-table">
          <thead>
            <tr><th>Service</th><th>Today</th><th>At launch</th><th>Status</th><th>Why</th></tr>
          </thead>
          <tbody>
            {RUNNING_COSTS.map((line) => (
              <tr key={line.service}>
                <td className="align-top">
                  <a href={line.pricing} target="_blank" rel="noreferrer" className="font-semibold text-indigo hover:underline">{line.service}</a>
                  <div className="text-xs text-muted">{line.role}</div>
                </td>
                <td className="align-top whitespace-nowrap">
                  <div>{line.now.plan}</div>
                  <div className="text-xs text-muted tabular-nums">{line.now.monthly ? `${usd(line.now.monthly)}/mo` : "—"}</div>
                </td>
                <td className="align-top whitespace-nowrap">
                  <div className="font-medium">{line.launch.plan}</div>
                  <div className="text-xs text-muted tabular-nums">{line.launch.monthly ? `${usd(line.launch.monthly)}/mo` : line.status === "usage" ? "per use" : "—"}</div>
                </td>
                <td className="align-top"><Pill tone={STATUS[line.status].tone}>{STATUS[line.status].label}</Pill></td>
                <td className="align-top min-w-64 text-xs text-muted">{line.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">Yearly fees are shown per month. Prices change: open a service&apos;s pricing page before paying. To change a line, edit <code>apps/admin/lib/running-costs.ts</code>.</p>
    </Panel>
  );
}
