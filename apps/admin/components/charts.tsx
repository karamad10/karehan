// Dependency-free, server-rendered SVG charts. No client JS, no chart library —
// safe to render directly in React Server Components.

export const CHART = {
  // The website's palette: forest first, orange as the second voice, then quiet supporting tones.
  primary: "#0F3D35",
  accent: "#EA7C20",
  sage: "#5E8C7C",
  sand: "#C99A6B",
  slate: "#7C8F8A",
  success: "#177344",
  danger: "#B42318",
  muted: "#46605A",
  line: "#E2E6E4",
  // Older names, kept so existing charts pick up the new palette.
  indigo: "#0F3D35",
  emerald: "#5E8C7C",
  ochre: "#EA7C20",
  violet: "#C99A6B",
  teal: "#5E8C7C",
  sky: "#7C8F8A",
  rose: "#C99A6B",
} as const;

function niceMax(v: number) {
  if (v <= 5) return 5;
  const mag = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / mag) * mag;
}

/** Filled area + line time-series chart. */
export function AreaChart({
  data,
  labels,
  color = CHART.indigo,
  height = 200,
}: {
  data: number[];
  labels?: string[];
  color?: string;
  height?: number;
}) {
  const W = 760;
  const H = height;
  const pad = { t: 12, r: 10, b: 22, l: 10 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const n = data.length;
  const max = niceMax(Math.max(1, ...data));
  const x = (i: number) => pad.l + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => pad.t + innerH - (v / max) * innerH;
  const id = `area-${color.replace("#", "")}`;
  const line = data.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L ${x(n - 1).toFixed(1)} ${(pad.t + innerH).toFixed(1)} L ${x(0).toFixed(1)} ${(pad.t + innerH).toFixed(1)} Z`;
  const grid = [0, 0.25, 0.5, 0.75, 1];
  const lastIdx = n - 1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {grid.map((g) => (
        <line key={g} x1={pad.l} x2={W - pad.r} y1={pad.t + g * innerH} y2={pad.t + g * innerH} stroke={CHART.line} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {n > 0 ? <circle cx={x(lastIdx)} cy={y(data[lastIdx] ?? 0)} r={3.5} fill={color} /> : null}
      {labels && labels.length ? (
        <>
          <text x={pad.l} y={H - 6} fontSize="11" fill={CHART.muted} textAnchor="start">{labels[0]}</text>
          <text x={W - pad.r} y={H - 6} fontSize="11" fill={CHART.muted} textAnchor="end">{labels[labels.length - 1]}</text>
        </>
      ) : null}
    </svg>
  );
}

/** Tiny inline trend line (no axes). */
export function Sparkline({ data, color = CHART.indigo, height = 36, width = 120 }: { data: number[]; color?: string; height?: number; width?: number }) {
  const n = data.length;
  const max = Math.max(1, ...data);
  const min = Math.min(0, ...data);
  const span = max - min || 1;
  const x = (i: number) => (n <= 1 ? width / 2 : (i / (n - 1)) * width);
  const y = (v: number) => height - 3 - ((v - min) / span) * (height - 6);
  const line = data.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} preserveAspectRatio="none" aria-hidden>
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Donut with a center total. */
export function Donut({
  segments,
  size = 160,
  centerLabel,
  centerSub,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  size?: number;
  centerLabel?: string;
  centerSub?: string;
}) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const stroke = 18;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={CHART.line} strokeWidth={stroke} />
          {total > 0 &&
            segments.map((s) => {
              const len = (s.value / total) * c;
              const el = (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </g>
        <text x="50%" y="47%" textAnchor="middle" fontSize="26" fontWeight="500" fill="#0F3D35" fontFamily="var(--font-display)">{centerLabel ?? total}</text>
        {centerSub ? <text x="50%" y="62%" textAnchor="middle" fontSize="11" fill={CHART.muted}>{centerSub}</text> : null}
      </svg>
      <ul className="space-y-1.5 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} />
            <span className="text-muted">{s.label}</span>
            <b className="ml-auto tabular-nums">{s.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Hiring funnel: each step scaled to the first step, with conversion %. */
export function Funnel({ steps, color = CHART.indigo }: { steps: Array<{ label: string; value: number }>; color?: string }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <div className="space-y-2.5">
      {steps.map((s, i) => {
        const widthPct = Math.max(2, Math.round((s.value / top) * 100));
        const conv = i === 0 ? 100 : Math.round((s.value / top) * 100);
        return (
          <div key={s.label}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium capitalize">{s.label.replaceAll("_", " ")}</span>
              <span className="text-muted">{s.value} · {conv}%</span>
            </div>
            <div className="h-7 overflow-hidden rounded-lg bg-line">
              <div className="flex h-full items-center rounded-sm px-2 text-xs font-medium text-white" style={{ width: `${widthPct}%`, background: color, opacity: 1 - i * 0.13 }}>
                {s.value}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Vertical column chart (e.g. day-of-week or small categorical series). */
export function Columns({ items, color = CHART.indigo, height = 160 }: { items: Array<{ label: string; value: number }>; color?: string; height?: number }) {
  const max = niceMax(Math.max(1, ...items.map((i) => i.value)));
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {items.map((it) => (
        <div key={it.label} className="flex flex-1 flex-col items-center justify-end gap-1.5">
          <span className="text-[10px] font-semibold tabular-nums text-muted">{it.value}</span>
          <div className="w-full rounded-t-md" style={{ height: `${Math.max(2, (it.value / max) * (height - 28))}px`, background: color }} />
          <span className="text-[10px] text-muted">{it.label}</span>
        </div>
      ))}
    </div>
  );
}
