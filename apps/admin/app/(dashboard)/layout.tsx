import { requireAdmin } from "@/lib/requireAdmin";
import { Sidebar } from "@/components/Sidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="min-h-screen flex">
      <Sidebar email={user.email ?? "admin"} />
      <main className="flex-1 p-6 overflow-auto">{children}</main>
    </div>
  );
}
