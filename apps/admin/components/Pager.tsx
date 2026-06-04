export const PAGE = 25;
export function Pager({ page, count, params, base }: { page: number; count: number; params: Record<string, string | undefined>; base: string }) {
  const pages = Math.max(1, Math.ceil(count / PAGE));
  const mk = (p: number) => { const u = new URLSearchParams(); Object.entries(params).forEach(([k, v]) => { if (v && k !== "page") u.set(k, v); }); u.set("page", String(p)); return `${base}?${u.toString()}`; };
  return (
    <div className="flex gap-3 text-sm items-center">
      {page > 1 ? <a href={mk(page - 1)} className="text-indigo">← Prev</a> : <span className="text-muted">← Prev</span>}
      <span className="text-muted">Page {page} of {pages}</span>
      {page < pages ? <a href={mk(page + 1)} className="text-indigo">Next →</a> : <span className="text-muted">Next →</span>}
    </div>
  );
}
