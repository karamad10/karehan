const RANGES = [7, 14, 30, 90] as const;

/** Server-rendered range switcher — plain links that set ?range=. */
export function RangeTabs({ range }: { range: number }) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-white p-1 shadow-sm">
      {RANGES.map((r) => {
        const active = r === range;
        return (
          <a
            key={r}
            href={`/analytics?range=${r}`}
            className={[
              "rounded-md px-3 py-1.5 text-sm font-semibold transition",
              active ? "bg-indigo text-white shadow-sm" : "text-muted hover:text-indigo",
            ].join(" ")}
          >
            {r}d
          </a>
        );
      })}
    </div>
  );
}
