import { useQuery, useQueryClient } from "@tanstack/react-query";
import { EMPLOYER_PUBLIC_SELECT } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useOrganization } from "../employer/useOrganization";
import { qk } from "../lib/queryKeys";

export function useEmployerProfile() {
  // The company profile belongs to the organization. Keyed on auth.uid() it
  // threw for every invited colleague — they have no employer_profiles row of
  // their own, and `.single()` on no rows is an error, so the whole company tab
  // failed rather than showing the company they work for.
  const { organizationId } = useOrganization();
  const uid = organizationId ?? undefined;
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: qk.employerProfile(uid),
    enabled: !!uid,
    queryFn: async () => {
      // Public company columns directly; contact details, licence number and
      // matching intent only through the members-only RPC (a direct select of
      // those columns is refused for every signed-in user).
      const [{ data }, { data: privateCols }] = await Promise.all([
        supabase.from("employer_profiles").select(EMPLOYER_PUBLIC_SELECT).eq("profile_id", uid!).maybeSingle(),
        supabase.rpc("employer_private_profile", { p_org: uid! }),
      ]);
      if (!data) return null;
      return { ...(data as object), ...((privateCols as object | null) ?? {}) } as Record<string, any>;
    },
  });
  return {
    uid,
    ...query,
    invalidate: () => qc.invalidateQueries({ queryKey: qk.employerProfile(uid) }),
  };
}
