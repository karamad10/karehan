import Link from "next/link";

/** The Segmented look, but each option is a link (for switching views, not form values). */
export function Segmented({ items, label }: { items: { href: string; label: string; active: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="inline-flex rounded-md bg-slateTint p-1">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={`rounded-sm px-3.5 py-1.5 text-sm transition ${i.active ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"}`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
