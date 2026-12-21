import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { Trend } from "@talentsouq/shared";
import { Sparkline, CHART } from "./charts";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** "Up 12% on last week" in words, not arrows — easier to read at a glance. */
export function DeltaPill({ trend, suffix = "vs last week" }: { trend: Trend; suffix?: string }) {
  const map = {
    up: "bg-successTint text-success",
    down: "bg-dangerTint text-danger",
    flat: "bg-slateTint text-muted",
  } as const;
  const word = trend.dir === "up" ? `Up ${trend.pct}%` : trend.dir === "down" ? `Down ${trend.pct}%` : "No change";
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-medium", map[trend.dir])}>
      {word}
      {suffix && trend.dir !== "flat" ? <span className="opacity-75">{suffix}</span> : null}
    </span>
  );
}

/** Page title in the website's display type, closed with the orange brand stop. */
export function PageHeader({
  title,
  eyebrow,
  description,
  actions,
}: {
  title: string;
  eyebrow?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 pb-2 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
        <h1 className="font-display text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
          {title}
          <span className="text-accent">.</span>
        </h1>
        {description ? <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

/** A flat white card, as on the website: no outline, the faintest shadow. */
export function Panel({
  title,
  eyebrow,
  description,
  icon: Icon,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  eyebrow?: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-md bg-surface shadow-card", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-lineSoft px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span className="mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-sm bg-primaryTint text-onPrimaryTint">
              <Icon size={17} aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0">
            {eyebrow ? <div className="text-xs text-muted">{eyebrow}</div> : null}
            <h2 className="font-display text-lg leading-snug text-ink">{title}</h2>
            {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

const kpiTone = {
  default: "bg-surface text-ink shadow-card",
  indigo: "bg-primary text-white",
  emerald: "bg-successTint text-success",
  ochre: "bg-primaryTint text-onPrimaryTint",
  danger: "bg-dangerTint text-danger",
} as const;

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
  href,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  tone?: keyof typeof kpiTone;
  meta?: React.ReactNode;
  delta?: Trend;
  spark?: number[];
  sparkColor?: string;
  href?: string;
  icon?: LucideIcon;
}) {
  const selected = accent ? "indigo" : tone ?? "default";
  const inverted = selected === "indigo";
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className={cn("flex items-center gap-2 text-sm", inverted ? "text-white/80" : selected === "default" ? "text-muted" : "")}>
          {Icon ? <Icon size={16} aria-hidden="true" /> : null}
          {label}
        </div>
        {delta && selected === "default" ? <DeltaPill trend={delta} suffix="" /> : null}
      </div>
      <div className="tabular mt-3 font-display text-[2rem] leading-none">{value}</div>
      {sub ? <div className={cn("mt-2 text-sm", inverted ? "text-white/80" : selected === "default" ? "text-muted" : "opacity-90")}>{sub}</div> : null}
      {spark && spark.length > 1 ? (
        <div className="-mb-1 mt-3">
          <Sparkline data={spark} width={240} height={32} color={inverted ? "rgba(255,255,255,0.85)" : sparkColor ?? CHART.primary} />
        </div>
      ) : null}
      {meta ? <div className={cn("mt-3 border-t pt-3 text-xs", inverted ? "border-white/20 text-white/85" : "border-lineSoft text-muted")}>{meta}</div> : null}
    </>
  );
  const classes = cn("block min-h-32 overflow-hidden rounded-md p-5", kpiTone[selected]);
  return href ? (
    <Link href={href} className={cn(classes, "transition hover:-translate-y-0.5 hover:shadow-lift")}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

export function Pill({ tone, children }: { tone: "ok" | "warn" | "danger" | "info" | "mut"; children: React.ReactNode }) {
  const map = {
    ok: "bg-successTint text-success",
    warn: "bg-primaryTint text-onPrimaryTint",
    danger: "bg-dangerTint text-danger",
    info: "bg-slateTint text-ink",
    mut: "bg-slateTint text-muted",
  } as const;
  return <span className={`inline-flex items-center whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-medium ${map[tone]}`}>{children}</span>;
}

export function BreakdownBar({ label, value, max, color, sub }: { label: string; value: number; max: number; color?: string; sub?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="mb-4 text-sm last:mb-0">
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <span className="truncate">{label}</span>
          {sub ? <div className="text-xs text-muted">{sub}</div> : null}
        </div>
        <span className="tabular font-medium">{value.toLocaleString()}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slateTint">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: color ?? CHART.primary }} />
      </div>
    </div>
  );
}

export function StatRow({ label, value, tone = "mut" }: { label: string; value: string | number; tone?: "ok" | "warn" | "danger" | "info" | "mut" }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-lineSoft py-2.5 last:border-0">
      <span className="text-sm text-muted">{label}</span>
      <Pill tone={tone}>{value}</Pill>
    </div>
  );
}

export function EmptyState({ title, children, icon: Icon }: { title: string; children?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="rounded-md bg-paper px-4 py-8 text-center">
      {Icon ? <Icon size={22} className="mx-auto mb-2 text-subtle" aria-hidden="true" /> : null}
      <div className="font-medium text-ink">{title}</div>
      {children ? <div className="mt-1 text-sm text-muted">{children}</div> : null}
    </div>
  );
}

/** A plain-language message strip: what happened, or what to watch out for. */
export function Notice({ tone = "info", children, icon: Icon }: { tone?: "ok" | "warn" | "danger" | "info"; children: React.ReactNode; icon?: LucideIcon }) {
  const map = {
    ok: "bg-successTint text-success",
    warn: "bg-primaryTint text-onPrimaryTint",
    danger: "bg-dangerTint text-danger",
    info: "bg-slateTint text-ink",
  } as const;
  return (
    <div role="status" className={cn("flex items-start gap-3 rounded-md px-4 py-3 text-sm", map[tone])}>
      {Icon ? <Icon size={18} className="mt-0.5 flex-none" aria-hidden="true" /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Grey placeholder blocks shown while a page loads. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-sm bg-slateTint", className)} />;
}
