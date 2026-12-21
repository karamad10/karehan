import type { ReactNode } from "react";

/** The sign-in style card used by login, reset and set-password pages. Same look as the website's auth pages. */
export function AuthShell({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/icon.svg" alt="" width={32} height={32} className="h-8 w-8" />
          <span className="font-display text-lg text-ink">
            Talent<span className="text-accent">Souq</span>
          </span>
        </div>
        <div className="rounded-2xl bg-surface p-6 shadow-card space-y-4">
          <div>
            {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
            <h1 className="font-display text-2xl text-ink">
              {title}
              <span className="text-accent">.</span>
            </h1>
            {intro ? <p className="mt-1.5 text-sm text-muted">{intro}</p> : null}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function AuthMessage({ tone, children }: { tone: "error" | "ok"; children: ReactNode }) {
  return (
    <p role="status" className={tone === "error" ? "rounded-md bg-dangerTint px-3 py-2 text-sm text-danger" : "rounded-md bg-successTint px-3 py-2 text-sm text-success"}>
      {children}
    </p>
  );
}
