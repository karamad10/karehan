import Link from "next/link";
import { requireAdmin } from "@/lib/requireAdmin";
import { Sidebar } from "@/components/Sidebar";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

async function maintenanceIsOn(): Promise<boolean> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", "maintenance").maybeSingle();
  return Boolean((data?.value as { enabled?: unknown } | null)?.enabled === true);
}

const MOBILE_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/analytics", label: "Analytics" },
  { href: "/users", label: "Users" },
  { href: "/jobs", label: "Jobs" },
  { href: "/reports", label: "Reports" },
  { href: "/content", label: "Content" },
  { href: "/broadcasts", label: "Broadcasts" },
  { href: "/health", label: "Health" },
  { href: "/testers", label: "Testers" },
  { href: "/test-data", label: "Test data" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const maintenance = await maintenanceIsOn();
  return (
    <div className="min-h-screen lg:flex">
      <Sidebar email={user.email ?? "admin"} />
      <div className="border-b border-line bg-surface px-4 py-3 lg:hidden">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold leading-none">TalentSouq</div>
            <div className="mt-1 text-xs text-muted">{user.email ?? "admin"}</div>
          </div>
        </div>
        <nav className="flex gap-2 overflow-x-auto pb-1">
          {MOBILE_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="shrink-0 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <main className="min-w-0 flex-1 overflow-auto">
        {maintenance ? (
          <div role="alert" data-testid="maintenance-banner" className="border-b border-line bg-ochreTint px-4 py-2 text-sm font-semibold text-ochre sm:px-6 lg:px-8">
            Maintenance mode is ON — the mobile app is closed to everyone except admins.{" "}
            <Link href="/health#app-switches" className="underline">Turn it off</Link>
          </div>
        ) : null}
        <div className="mx-auto w-full max-w-[1720px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{children}</div>
      </main>
    </div>
  );
}
