import { Suspense } from "react";
import { requireAdmin } from "@/lib/requireAdmin";
import { runHealthChecks, type Check, type CheckStatus } from "@/lib/health";
import { Activity, ChevronDown, Loader2 } from "lucide-react";
import { PageHeader, Pill, EmptyState } from "@/components/ui";
import { AppSwitches } from "./AppSwitches";

export const dynamic = "force-dynamic"; // never cache — this page's whole job is "right now"

const TONE: Record<CheckStatus, "ok" | "warn" | "danger"> = { ok: "ok", warn: "warn", down: "danger" };
const LABEL: Record<CheckStatus, string> = { ok: "Up", warn: "Slow or odd", down: "Down" };

function CheckRow({ check }: { check: Check }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-lineSoft py-3 last:border-0">
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-ink">{check.name}</div>
        <div className="truncate text-xs text-muted">{check.detail}</div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {check.latencyMs !== undefined ? (
          <span className="text-xs tabular-nums text-muted">{check.latencyMs}ms</span>
        ) : null}
        <Pill tone={TONE[check.status]}>{LABEL[check.status]}</Pill>
      </div>
    </div>
  );
}

function summarize(checks: Check[]): { status: CheckStatus; text: string } {
  const down = checks.filter((c) => c.status === "down").length;
  const warn = checks.filter((c) => c.status === "warn").length;
  if (down > 0) return { status: "down", text: `${down} down${warn ? `, ${warn} degraded` : ""}` };
  if (warn > 0) return { status: "warn", text: `${warn} degraded` };
  return { status: "ok", text: "Everything is up" };
}

async function LiveChecks() {
  const report = await runHealthChecks();
  const groups = [
    { title: "Database & backend", eyebrow: "Supabase", checks: report.core },
    { title: "Server functions", eyebrow: "Probed without sending anything", checks: report.edgeFunctions },
    { title: "Website & domain", eyebrow: "Legal pages, deep links, admin", checks: report.publicWeb },
  ];
  const overall = summarize([...report.core, ...report.edgeFunctions, ...report.publicWeb]);

  return (
    <details className="group rounded-md bg-surface shadow-card" open={overall.status !== "ok"}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
        <span className="flex items-center gap-3">
          <span className="grid h-8 w-8 place-items-center rounded-sm bg-primaryTint text-onPrimaryTint"><Activity size={17} aria-hidden="true" /></span>
          <span>
            <span className="block font-display text-lg text-ink">Technical checks</span>
            <span className="block text-sm text-muted">Is every part of TalentSouq up right now? Run fresh each time you open this page.</span>
          </span>
        </span>
        <span className="flex items-center gap-3">
          <Pill tone={TONE[overall.status]}>{overall.text}</Pill>
          <ChevronDown size={18} className="text-muted transition group-open:rotate-180" aria-hidden="true" />
        </span>
      </summary>
      <div className="grid gap-5 border-t border-lineSoft p-5 xl:grid-cols-3">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="text-xs text-muted">{g.eyebrow}</div>
            <h3 className="mb-1 font-display text-base text-ink">{g.title}</h3>
            {g.checks.length ? g.checks.map((c) => <CheckRow key={c.name} check={c} />) : <EmptyState title="No checks configured" />}
          </div>
        ))}
      </div>
    </details>
  );
}

export default async function HealthPage({ searchParams }: { searchParams: Promise<{ switch?: string; at?: string }> }) {
  await requireAdmin("owner");
  const { switch: notice, at } = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Settings"
        title="App status"
        description="Close the app for maintenance, or make people update to a newer version. Changes reach phones within about a minute."
      />

      {/* The switches render straight away; the probes stream in after, so a slow or failing
          dependency never delays turning maintenance on during an incident. */}
      <AppSwitches notice={notice} />

      <Suspense
        key={at ?? "first"}
        fallback={
          <div className="flex items-center gap-3 rounded-md bg-surface px-5 py-4 text-sm text-muted shadow-card">
            <Loader2 size={16} className="animate-spin text-accent" aria-hidden="true" /> Running technical checks…
          </div>
        }
      >
        <LiveChecks />
      </Suspense>
    </div>
  );
}
