"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Briefcase,
  FlaskConical,
  History,
  Flag,
  House,
  LogOut,
  Megaphone,
  Menu,
  ReceiptText,
  Settings2,
  Activity,
  Tags,
  Trash2,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { signOutAction } from "@/app/login/actions";
import type { AdminRole } from "@/lib/requireAdmin";

type Item = { href: string; label: string; hint: string; icon: LucideIcon; badge?: "reports" | "skills"; ownerOnly?: true; staffOnly?: true };
type Group = { label: string | null; items: Item[]; quiet?: boolean };

/**
 * The menu, grouped by what you came to do. Day-to-day work sits at the top;
 * the technical pages are tucked into "Behind the scenes" at the bottom.
 */
const GROUPS: Group[] = [
  { label: null, items: [{ href: "/", label: "Home", hint: "What needs you today", icon: House }] },
  {
    label: "Day to day",
    items: [
      { href: "/reports", label: "Reports", hint: "Things people flagged", icon: Flag, badge: "reports" },
      { href: "/users", label: "People", hint: "Job seekers and employers", icon: Users },
      { href: "/jobs", label: "Jobs", hint: "Every job listing", icon: Briefcase },
      { href: "/content", label: "Skills & categories", hint: "Review new skills", icon: Tags, badge: "skills" },
    ],
  },
  {
    label: "Grow",
    items: [
      { href: "/analytics", label: "Insights", hint: "Charts and trends", icon: BarChart3 },
      { href: "/broadcasts", label: "Announcements", hint: "Message everyone in the app", icon: Megaphone, ownerOnly: true },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/settings", label: "App settings", hint: "Features and emails", icon: Settings2, ownerOnly: true },
      { href: "/health", label: "App status", hint: "Maintenance and versions", icon: Activity, ownerOnly: true },
    ],
  },
  {
    label: "Behind the scenes",
    quiet: true,
    items: [
      { href: "/activity", label: "Activity", hint: "Who did what, and when", icon: History, staffOnly: true },
      { href: "/costs", label: "Running costs", hint: "What we pay each month", icon: ReceiptText, ownerOnly: true },
      { href: "/testers", label: "Testers", hint: "Beta testers", icon: FlaskConical, ownerOnly: true },
      { href: "/test-data", label: "Test data", hint: "Clean up before launch", icon: Trash2, ownerOnly: true },
    ],
  },
];

export const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({ counts, role, onNavigate }: { counts: { reports: number; skills: number }; role: AdminRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  // Owner-only pages are hidden from operations and viewer admins (B2); the
  // pages themselves refuse them too.
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => (role === "owner" || !i.ownerOnly) && (role !== "viewer" || !i.staffOnly)) })).filter((g) => g.items.length > 0);
  return (
    <nav aria-label="Admin sections" className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.label ?? "home"} className="flex flex-col gap-0.5">
          {group.label ? <div className="px-3 pb-1.5 text-xs text-white/50">{group.label}</div> : null}
          {group.items.map((item) => {
            const current = isCurrent(pathname, item.href);
            const count = item.badge ? counts[item.badge] : 0;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={current ? "page" : undefined}
                title={item.hint}
                className={[
                  "group flex items-center gap-3 rounded-md px-3 py-2.5 text-[15px] transition-colors",
                  current ? "bg-white text-ink" : group.quiet ? "text-white/60 hover:bg-white/10 hover:text-white" : "text-white/85 hover:bg-white/10 hover:text-white",
                ].join(" ")}
              >
                <Icon size={18} aria-hidden="true" className={current ? "text-accent" : ""} />
                <span className="flex-1">{item.label}</span>
                {count > 0 ? (
                  <span
                    className={[
                      "tabular min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-medium",
                      item.badge === "reports" ? "bg-accent text-primary" : current ? "bg-slateTint text-ink" : "bg-white/15 text-white",
                    ].join(" ")}
                    aria-label={`${count} waiting`}
                  >
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      {/* The app icon, the same mark as the website and the phone app. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/icon.svg" alt="" width={36} height={36} className="h-9 w-9 rounded-sm ring-1 ring-white/30" />
      <span className="leading-tight">
        <span className="block font-display text-lg text-white">
          Talent<span className="text-accent">Souq</span>
        </span>
        <span className="block text-xs text-white/60">Team dashboard</span>
      </span>
    </Link>
  );
}

function SignOut({ email }: { email: string }) {
  return (
    <form action={signOutAction} className="border-t border-white/10 pt-4">
      <div className="truncate text-sm text-white/75" title={email}>{email}</div>
      <button type="submit" className="mt-2 inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-white/70 transition hover:bg-white/10 hover:text-white">
        <LogOut size={16} aria-hidden="true" /> Sign out
      </button>
    </form>
  );
}

export function Sidebar({ email, counts, role }: { email: string; counts: { reports: number; skills: number }; role: AdminRole }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Desktop: a fixed forest rail. */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 overflow-y-auto bg-primary px-3 py-5 lg:flex">
        <div className="px-2"><Brand /></div>
        <div className="flex-1"><NavList counts={counts} role={role} /></div>
        <div className="px-2"><SignOut email={email} /></div>
      </aside>

      {/* Phone and tablet: a top bar with a menu button that slides the same menu in. */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-primary px-4 py-3 lg:hidden">
        <Brand />
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md border border-white/25 px-3 py-2 text-sm text-white" aria-expanded={open}>
          <Menu size={18} aria-hidden="true" /> Menu
          {counts.reports > 0 ? <span className="rounded-full bg-accent px-1.5 text-xs text-primary">{counts.reports}</span> : null}
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-fade-in flex-col gap-6 overflow-y-auto bg-primary px-3 py-5">
            <div className="flex items-center justify-between px-2">
              <Brand />
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-2 text-white/80 hover:bg-white/10" aria-label="Close menu">
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1"><NavList counts={counts} role={role} onNavigate={() => setOpen(false)} /></div>
            <div className="px-2"><SignOut email={email} /></div>
          </div>
        </div>
      ) : null}
    </>
  );
}
