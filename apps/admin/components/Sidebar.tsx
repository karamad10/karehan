import Link from "next/link";
import { signOutAction } from "@/app/login/actions";

const ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/users", label: "Users" },
  { href: "/jobs", label: "Jobs" },
  { href: "/content", label: "Content" },
  { href: "/broadcasts", label: "Broadcasts" },
];

export function Sidebar({ email }: { email: string }) {
  return (
    <aside className="w-52 shrink-0 bg-indigoDeep text-white p-4 flex flex-col">
      <div className="font-semibold text-lg px-2 pb-4">Karehan</div>
      <nav className="flex-1 space-y-0.5">
        {ITEMS.map((i) => (
          <Link key={i.href} href={i.href} className="block px-3 py-2 rounded-lg text-sm text-white/75 hover:bg-white/10">
            {i.label}
          </Link>
        ))}
      </nav>
      <form action={signOutAction} className="px-2 pt-3 text-xs text-white/50">
        <div>{email}</div>
        <button type="submit" className="underline mt-1">Sign out</button>
      </form>
    </aside>
  );
}
