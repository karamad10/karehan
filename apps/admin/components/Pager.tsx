export const PAGE = 25;
export function Pager({ page, count, params, base }: { page: number; count: number; params: Record<string, string | undefined>; base: string }) {
  const pages = Math.max(1, Math.ceil(count / PAGE));
  const mk = (p: number) => { const u = new URLSearchParams(); Object.entries(params).forEach(([k, v]) => { if (v && k !== "page") u.set(k, v); }); u.set("page", String(p)); return `${base}?${u.toString()}`; };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-sm">
      <div className="font-medium text-muted">{count.toLocaleString()} total · Page {page} of {pages}</div>
      <div className="flex gap-2">
        {page > 1 ? <a href={mk(page - 1)} className="btn-secondary min-h-9 px-3 py-1.5 text-xs">Prev</a> : <span className="inline-flex min-h-9 items-center rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted/60">Prev</span>}
        {page < pages ? <a href={mk(page + 1)} className="btn-secondary min-h-9 px-3 py-1.5 text-xs">Next</a> : <span className="inline-flex min-h-9 items-center rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted/60">Next</span>}
      </div>
    </div>
  );
}
