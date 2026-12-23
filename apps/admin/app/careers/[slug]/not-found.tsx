import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";

export const metadata: Metadata = { title: "Career page not found · TalentSouq" };

/** Job seekers land here from old links, so no way back to the team's sign-in page. */
export default function CareerPageNotFound() {
  return (
    <AuthShell title="Career page not found" intro="The link may be old, or the company no longer has a career page here. Ask the company for a new link, or find its jobs in the TalentSouq app.">
      {null}
    </AuthShell>
  );
}
