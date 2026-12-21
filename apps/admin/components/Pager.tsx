import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE = 25;

/** "Showing 26–50 of 477" with Previous / Next. Client-side links, so paging is instant. */
export function Pager({ page, count, params, base }: { page: number; count: number; params: Record<string, string | undefined>; base: string }) {
  const pages = Math.max(1, Math.ceil(count / PAGE));
  if (count <= PAGE) return null;
  const mk = (p: number) => {
    const u = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && k !== "page") u.set(k, v);
    });
    if (p > 1) u.set("page", String(p));
    const qs = u.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const from = (page - 1) * PAGE + 1;
  const to = Math.min(page * PAGE, count);
  const disabled = "inline-flex min-h-10 items-center gap-1 rounded-md px-3 text-sm text-subtle/50";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm">
      <div className="text-muted">
        Showing <span className="tabular text-ink">{from}–{to}</span> of <span className="tabular text-ink">{count.toLocaleString()}</span>
      </div>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={mk(page - 1)} className="btn-secondary"><ChevronLeft size={16} aria-hidden="true" /> Previous</Link>
        ) : (
          <span className={disabled}><ChevronLeft size={16} aria-hidden="true" /> Previous</span>
        )}
        {page < pages ? (
          <Link href={mk(page + 1)} className="btn-secondary">Next <ChevronRight size={16} aria-hidden="true" /></Link>
        ) : (
          <span className={disabled}>Next <ChevronRight size={16} aria-hidden="true" /></span>
        )}
      </div>
    </div>
  );
}
