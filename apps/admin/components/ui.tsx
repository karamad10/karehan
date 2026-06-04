export function KpiCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 border ${accent ? "bg-indigo text-white border-transparent" : "bg-surface border-line"}`}>
      <div className={`text-[11px] uppercase tracking-wide font-bold ${accent ? "text-white/70" : "text-muted"}`}>{label}</div>
      <div className="text-2xl font-semibold mt-1.5">{value}</div>
      {sub ? <div className={`text-[11px] mt-1 ${accent ? "text-white/75" : "text-muted"}`}>{sub}</div> : null}
    </div>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "warn" | "danger" | "info" | "mut"; children: React.ReactNode }) {
  const map = {
    ok: "bg-emeraldTint text-emerald", warn: "bg-ochreTint text-ochre",
    danger: "bg-dangerTint text-danger", info: "bg-indigoTint text-indigo", mut: "bg-paper text-muted",
  } as const;
  return <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${map[tone]}`}>{children}</span>;
}

export function BreakdownBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="text-sm mb-2.5">
      <div className="flex justify-between mb-1"><span>{label}</span><b>{value}</b></div>
      <div className="h-1.5 rounded-full bg-line overflow-hidden"><span className="block h-full" style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}
