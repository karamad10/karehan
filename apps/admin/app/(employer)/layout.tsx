import Link from "next/link";
import { requireEmployer } from "@/lib/requireEmployer";
import { EmployerSidebar } from "@/components/EmployerSidebar";

const MOBILE_LINKS = [
  { href: "/employer", label: "Overview" },
  { href: "/employer/people", label: "People" },
  { href: "/employer/recruiters", label: "Recruiters" },
  { href: "/employer/companies", label: "Companies" },
];

export default async function EmployerLayout({ children }: { children: React.ReactNode }) {
  const { user, companyName } = await requireEmployer();
  return (
    <div className="min-h-screen lg:flex">
      <EmployerSidebar email={user.email ?? "employer"} company={companyName} />
      <div className="border-b border-line bg-surface px-4 py-3 lg:hidden">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <div className="font-semibold leading-none">{companyName}</div>
            <div className="mt-1 text-xs text-muted">{user.email ?? "employer"}</div>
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
        <div className="mx-auto w-full max-w-[1720px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{children}</div>
      </main>
    </div>
  );
}
