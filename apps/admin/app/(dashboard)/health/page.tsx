import { Suspense } from "react";
import { requireAdmin } from "@/lib/requireAdmin";
import { runHealthChecks, type Check, type CheckStatus } from "@/lib/health";
import { PageHeader, Panel, Pill, EmptyState } from "@/components/ui";
import { AppSwitches } from "./AppSwitches";

export const dynamic = "force-dynamic"; // never cache — this page's whole job is "right now"

const TONE: Record<CheckStatus, "ok" | "warn" | "danger"> = { ok: "ok", warn: "warn", down: "danger" };
const LABEL: Record<CheckStatus, string> = { ok: "Healthy", warn: "Degraded", down: "Down" };

function CheckRow({ check }: { check: Check }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-ink">{check.name}</div>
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
  return { status: "ok", text: "All healthy" };
}

async function LiveChecks() {
  const report = await runHealthChecks();
  const groups = [
    { title: "Database & Backend", eyebrow: "Supabase", checks: report.core },
    { title: "Edge Functions", eyebrow: "Deno, invoked via HTTPS", checks: report.edgeFunctions },
    { title: "Public Web & Domain", eyebrow: "Legal pages, deep links, admin", checks: report.publicWeb },
  ];
  const overall = summarize([...report.core, ...report.edgeFunctions, ...report.publicWeb]);

  return (
    <>
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted">Live checks</h2>
        <Pill tone={TONE[overall.status]}>{overall.text}</Pill>
      </div>
      {groups.map((g) => (
        <Panel key={g.title} title={g.title} eyebrow={g.eyebrow}>
          {g.checks.length ? g.checks.map((c) => <CheckRow key={c.name} check={c} />) : <EmptyState title="No checks configured" />}
        </Panel>
      ))}
    </>
  );
}

export default async function HealthPage({ searchParams }: { searchParams: Promise<{ switch?: string }> }) {
  await requireAdmin();
  const { switch: notice } = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Live checks"
        title="System health"
        description="App switches first, then pings of the database, every deployed Edge Function, and the public domain, run fresh on every load. A function is probed with an OPTIONS preflight, which Supabase answers before JWT verification, so nothing here sends a real email, push, or Stripe/Claude call."
      />

      {/* The switches render straight away; the probes stream in after, so a slow or failing
          dependency never delays turning maintenance on during an incident. */}
      <AppSwitches notice={notice} />

      <Suspense fallback={<Panel title="Running live checks…" eyebrow="Please wait"><EmptyState title="Pinging the database, functions and domain" /></Panel>}>
        <LiveChecks />
      </Suspense>

      <p className="text-xs text-muted">
        The public-web checks reflect known launch blockers — see <code>TODO.md</code> in the repo.
        A red <code>talentsouq.it.com</code> row or a stale Vercel deployment here is expected until those
        are resolved, not a regression.
      </p>
    </div>
  );
}
