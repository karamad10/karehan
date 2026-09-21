import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useOrganization } from "./useOrganization";

/**
 * Employer branding: free for the first 12 months, then a paid add-on.
 *
 * The window is per organization and starts at account creation
 * (20260921100200_employer_branding_grant.sql). Premium includes branding
 * outright, so it never sees any of this.
 *
 * The grant is advisory in the UI — it tells the employer what is happening
 * before it happens. Nothing here disables the career page; switching a lapsed
 * account off is a commercial decision, and doing it silently in the client
 * would be the wrong place for it either way.
 */
export function useBrandingGrant() {
  const { organizationId } = useOrganization();
  const orgId = organizationId ?? undefined;

  return useQuery({
    queryKey: ["branding-grant", orgId],
    enabled: !!orgId,
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const [{ data: grant }, { data: included }] = await Promise.all([
        supabase
          .from("employer_branding_grants")
          .select("free_until, paid_until")
          .eq("organization_id", orgId!)
          .maybeSingle(),
        supabase.rpc("branding_included", { p_org: orgId! }),
      ]);
      const freeUntil = (grant?.free_until as string | null) ?? null;
      const paidUntil = (grant?.paid_until as string | null) ?? null;
      const daysLeft = freeUntil
        ? Math.ceil((Date.parse(freeUntil) - Date.now()) / 86_400_000)
        : null;
      return {
        included: included === true,
        freeUntil,
        paidUntil,
        daysLeft,
        /** Worth telling the employer about; silent for the first ten months. */
        endingSoon: !paidUntil && daysLeft !== null && daysLeft > 0 && daysLeft <= 60,
      };
    },
  });
}
