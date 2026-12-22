import { CalendarClock, Receipt, Wallet } from "lucide-react";
import { requireAdmin } from "@/lib/requireAdmin";
import { KpiCard, PageHeader, Pill } from "@/components/ui";
import { PRICES_CHECKED, RUNNING_COSTS, costTotals, shown, spentOn, usd, type CostLine, type CostStatus } from "@/lib/running-costs";

const STATUS: Record<CostStatus, { label: string; tone: "warn" | "ok" | "info" | "mut" }> = {
  paid: { label: "Paid plan", tone: "ok" },
  free: { label: "Free", tone: "mut" },
  once: { label: "One-off or yearly", tone: "mut" },
  usage: { label: "Pay per use", tone: "info" },
};

const fmtSince = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "Today", outside the component so rendering stays pure. */
const today = () => new Date();

function spentText(line: CostLine, asOf: Date) {
  if (line.uncounted) return "not counted";
  const spent = spentOn(line, asOf);
  return spent ? `${line.estimate ? "≈ " : ""}${usd(shown(spent))} so far` : null;
}

/** What TalentSouq pays for each month. The figures live in lib/running-costs.ts. */
export default async function CostsPage() {
  await requireAdmin("owner");
  const asOf = today();
  const totals = costTotals(asOf);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Behind the scenes"
        title="Running costs"
        description={`Every service TalentSouq pays for, in US dollars. Prices last checked ${PRICES_CHECKED}.`}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard icon={Wallet} label="Each month" value={usd(shown(totals.monthly))} sub={`Plus pay-per-use: ${totals.usageBased.map((l) => l.service).join(", ")}`} accent />
        <KpiCard icon={CalendarClock} label="Each year at this rate" value={usd(shown(totals.monthly * 12))} />
        <KpiCard
          icon={Receipt}
          label="Spent so far"
          value={usd(shown(totals.spent))}
          sub={totals.uncounted.length ? `Not counted: ${totals.uncounted.map((l) => l.service).join(", ")}` : "Since the project started, 3 Jun 2026"}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {RUNNING_COSTS.map((line) => {
          const spent = spentText(line, asOf);
          return (
            <article key={line.service} className="flex flex-col gap-3 rounded-md bg-surface p-5 shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-lg leading-snug text-ink">{line.service}</h2>
                  <div className="text-sm text-muted">{line.role}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="tabular font-display text-xl text-ink">
                    {line.monthly ? usd(shown(line.monthly)) : line.status === "usage" ? "Per use" : line.status === "free" ? "Free" : "One-off"}
                  </div>
                  {line.monthly ? <div className="text-xs text-muted">a month</div> : null}
                </div>
              </div>
              <p className="text-sm leading-relaxed text-ink">{line.howWeUse}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-lineSoft pt-3 text-xs text-muted">
                <Pill tone={STATUS[line.status].tone}>{STATUS[line.status].label}</Pill>
                <span>{line.plan}</span>
                {line.since ? <span>· since {line.estimate ? "≈ " : ""}{fmtSince(line.since)}</span> : null}
                {spent ? <span>· {spent}</span> : null}
              </div>
              {line.note ? <p className="text-xs leading-relaxed text-muted">{line.note}</p> : null}
            </article>
          );
        })}
      </div>

      <p className="text-xs text-muted">
        Monthly plans count by the day from their start date; yearly fees are shown per month. ≈ marks an estimated start date.
        To change a line, edit <code>apps/admin/lib/running-costs.ts</code>.
      </p>
    </div>
  );
}
