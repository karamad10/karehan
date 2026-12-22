import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { requireAdmin } from "@/lib/requireAdmin";
import { getAttention } from "@/lib/attention";
import { Sidebar } from "@/components/Sidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const attention = await getAttention();
  return (
    <div className="min-h-screen lg:flex">
      <Sidebar email={user.email ?? "admin"} role={user.adminRole} counts={{ reports: attention.openReports, skills: attention.skillsToReview }} />
      <main className="min-w-0 flex-1">
        {attention.maintenanceOn ? (
          <div role="alert" data-testid="maintenance-banner" className="flex flex-wrap items-center gap-2 bg-primaryTint px-4 py-2.5 text-sm text-onPrimaryTint sm:px-6 lg:px-10">
            <TriangleAlert size={16} aria-hidden="true" />
            <span className="font-medium">Maintenance mode is ON — the mobile app is closed to everyone except admins.</span>
            <Link href="/health#app-switches" className="underline underline-offset-2">Turn it off</Link>
          </div>
        ) : null}
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</div>
      </main>
    </div>
  );
}
