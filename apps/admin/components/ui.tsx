import type { Trend } from "@talentsouq/shared";
import { Sparkline } from "./charts";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function DeltaPill({ trend, suffix }: { trend: Trend; suffix?: string }) {
  const map = {
    up: "bg-emeraldTint text-emerald",
    down: "bg-dangerTint text-danger",
    flat: "bg-paper text-muted ring-1 ring-line",
  } as const;
  const arrow = trend.dir === "up" ? "▲" : trend.dir === "down" ? "▼" : "▪";
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold leading-none", map[trend.dir])}>
      {arrow} {trend.pct}%{suffix ? ` ${suffix}` : ""}
    </span>
  );
}

export function SectionTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mt-2">
      <h2 className="text-lg font-bold tracking-tight text-ink">{children}</h2>
      {sub ? <p className="text-sm text-muted">{sub}</p> : null}
    </div>
  );
}

const cardTone = {
  default: "bg-surface border-line",
  indigo: "bg-indigo text-white border-transparent",
  emerald: "bg-emerald text-white border-transparent",
  ochre: "bg-ochre text-white border-transparent",
  danger: "bg-danger text-white border-transparent",
} as const;

export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow ? <div className="text-[11px] font-bold uppercase tracking-wide text-muted">{eyebrow}</div> : null}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  title,
  eyebrow,
  actions,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface shadow-sm", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          {eyebrow ? <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{eyebrow}</div> : null}
          <h2 className="font-bold text-ink">{title}</h2>
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  accent,
  tone,
  meta,
  delta,
  spark,
  sparkColor,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  tone?: keyof typeof cardTone;
  meta?: React.ReactNode;
  delta?: Trend;
  spark?: number[];
  sparkColor?: string;
}) {
  const selectedTone = accent ? "indigo" : tone ?? "default";
  const inverted = selectedTone !== "default";
  return (
    <div className={cn("relative min-h-32 overflow-hidden rounded-xl border p-4 shadow-sm", cardTone[selectedTone])}>
      <div className="flex items-start justify-between gap-2">
        <div className={cn("text-[11px] font-bold uppercase tracking-wide", inverted ? "text-white/75" : "text-muted")}>{label}</div>
        {delta && !inverted ? <DeltaPill trend={delta} /> : null}
      </div>
      <div className="mt-2 text-3xl font-semibold leading-none tracking-tight">{value}</div>
      {sub ? <div className={cn("mt-2 text-xs", inverted ? "text-white/80" : "text-muted")}>{sub}</div> : null}
      {spark && spark.length > 1 ? (
        <div className="mt-3 -mb-1 opacity-90">
          <Sparkline data={spark} width={240} height={32} color={inverted ? "rgba(255,255,255,0.85)" : sparkColor ?? "#2B3A67"} />
        </div>
      ) : null}
      {meta ? <div className={cn("mt-3 border-t pt-3 text-xs", inverted ? "border-white/20 text-white/85" : "border-line text-muted")}>{meta}</div> : null}
    </div>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "warn" | "danger" | "info" | "mut"; children: React.ReactNode }) {
  const map = {
    ok: "bg-emeraldTint text-emerald ring-1 ring-emerald/10",
    warn: "bg-ochreTint text-ochre ring-1 ring-ochre/10",
    danger: "bg-dangerTint text-danger ring-1 ring-danger/10",
    info: "bg-indigoTint text-indigo ring-1 ring-indigo/10",
    mut: "bg-paper text-muted ring-1 ring-line",
  } as const;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold leading-none ${map[tone]}`}>{children}</span>;
}

export function BreakdownBar({ label, value, max, color, sub }: { label: string; value: number; max: number; color: string; sub?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="mb-4 text-sm last:mb-0">
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <div>
          <span className="font-medium">{label}</span>
          {sub ? <div className="text-xs text-muted">{sub}</div> : null}
        </div>
        <b className="text-base leading-none">{value}</b>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: color }} /></div>
    </div>
  );
}

export function StatRow({ label, value, tone = "mut" }: { label: string; value: string | number; tone?: "ok" | "warn" | "danger" | "info" | "mut" }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0">
      <span className="text-sm text-muted">{label}</span>
      <Pill tone={tone}>{value}</Pill>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-paper/45 px-4 py-8 text-center">
      <div className="font-semibold text-ink">{title}</div>
      {children ? <div className="mt-1 text-sm text-muted">{children}</div> : null}
    </div>
  );
}

export function ProgressRing({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-3">
      <div
        className="grid size-16 place-items-center rounded-full"
        style={{ background: `conic-gradient(#1F6F5C ${pct}%, #EBE4D7 ${pct}% 100%)` }}
      >
        <div className="grid size-12 place-items-center rounded-full bg-white text-sm font-bold">{pct}%</div>
      </div>
      <div>
        <div className="font-semibold">{label}</div>
        <div className="text-xs text-muted">Current share</div>
      </div>
    </div>
  );
}
