import type { ReactNode } from "react";
import Link from "next/link";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-12 sm:px-8">
      <article className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-10">
        <Link href="/" className="text-sm font-semibold text-primary">TalentSouq</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated: {updated}</p>
        <div className="mt-8 space-y-7 text-[15px] leading-7 text-ink [&_a]:text-primary [&_a]:underline [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
        <footer className="mt-10 border-t border-line pt-6 text-sm text-muted">
          TalentSouq — By Triovate
        </footer>
      </article>
    </main>
  );
}
