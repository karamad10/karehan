"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/login/actions";

const ITEMS = [
  { href: "/", label: "Overview", kicker: "Signals" },
  { href: "/analytics", label: "Analytics", kicker: "Trends" },
  { href: "/users", label: "Users", kicker: "Accounts" },
  { href: "/jobs", label: "Jobs", kicker: "Moderation" },
  { href: "/reports", label: "Reports", kicker: "Safety" },
  { href: "/content", label: "Content", kicker: "Taxonomy" },
  { href: "/broadcasts", label: "Broadcasts", kicker: "Comms" },
  { href: "/health", label: "Health", kicker: "Live" },
  { href: "/testers", label: "Testers", kicker: "Beta" },
  { href: "/test-data", label: "Test data", kicker: "Clean-up" },
];

export function Sidebar({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-indigoDeep text-white shadow-xl lg:flex">
      <div className="border-b border-white/10 px-5 py-5">
        <div className="text-lg font-semibold leading-none">TalentSouq</div>
        <div className="mt-2 text-xs font-medium text-white/45">Admin command panel</div>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {ITEMS.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={[
              "group flex items-center justify-between rounded-xl px-3 py-3 text-sm transition",
              pathname === i.href ? "bg-white text-indigoDeep shadow-sm" : "text-white/70 hover:bg-white/10 hover:text-white",
            ].join(" ")}
          >
            <span className="font-semibold">{i.label}</span>
            <span className={pathname === i.href ? "text-[10px] font-bold uppercase text-indigo/70" : "text-[10px] font-bold uppercase text-white/35 group-hover:text-white/55"}>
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
