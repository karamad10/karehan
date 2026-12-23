import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";

export const metadata: Metadata = { title: "Page not found · TalentSouq" };

/** Any address that doesn't exist. */
export default function NotFound() {
  return (
    <AuthShell title="Page not found" intro="The link may be old, or the page may have been removed.">
      <Link className="btn-primary inline-flex" href="/">Back to the start</Link>
    </AuthShell>
  );
}
