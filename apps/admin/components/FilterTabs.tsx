import Link from "next/link";

/** A row of quick filters ("Everyone 477 · Job seekers 339 · …"). Plain links, so the page stays fast and shareable. */
export function FilterTabs({ tabs, label }: { tabs: { href: string; label: string; count?: number; active: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={[
            "inline-flex shrink-0 items-center gap-2 rounded-md px-3.5 py-2 text-sm transition-colors",
            t.active ? "bg-primary text-white" : "bg-surface text-muted shadow-card hover:text-ink",
          ].join(" ")}
        >
          {t.label}
          {t.count !== undefined ? (
            <span className={`tabular rounded-sm px-1.5 text-xs ${t.active ? "bg-white/15 text-white" : "bg-slateTint text-muted"}`}>{t.count.toLocaleString()}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
