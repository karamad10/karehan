"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/login/actions";

const ITEMS = [
  { href: "/employer", label: "Overview", kicker: "Signals" },
  { href: "/employer/people", label: "People", kicker: "Applicants" },
  { href: "/employer/recruiters", label: "Recruiters", kicker: "Team" },
  { href: "/employer/companies", label: "Companies", kicker: "Clients" },
];

export function EmployerSidebar({ email, company }: { email: string; company: string }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-primaryDeep text-white shadow-xl lg:flex">
      <div className="border-b border-white/10 px-5 py-5">
        <div className="text-lg font-semibold leading-none">{company}</div>
        <div className="mt-2 text-xs font-medium text-white/45">Employer console</div>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={[
              "group flex items-center justify-between rounded-xl px-3 py-3 text-sm transition",
              pathname === i.href ? "bg-white text-primaryDeep shadow-sm" : "text-white/70 hover:bg-white/10 hover:text-white",
            ].join(" ")}
          >
            <span className="font-semibold">{i.label}</span>
            <span className={pathname === i.href ? "text-[10px] font-bold uppercase text-primary/70" : "text-[10px] font-bold uppercase text-white/35 group-hover:text-white/55"}>
              {i.kicker}
            </span>
          </Link>
        ))}
      </nav>
      <form action={signOutAction} className="border-t border-white/10 p-5 text-xs">
        <div className="truncate font-medium text-white/75">{email}</div>
        <button type="submit" className="mt-3 rounded-lg border border-white/10 px-3 py-2 font-semibold text-white/70 transition hover:bg-white/10 hover:text-white">
          Sign out
        </button>
      </form>
    </aside>
  );
}
