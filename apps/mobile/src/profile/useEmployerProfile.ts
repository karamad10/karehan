import { useQuery, useQueryClient } from "@tanstack/react-query";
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
      const { data } = await supabase
        .from("employer_profiles")
        .select("*")
        .eq("profile_id", uid!)
        .maybeSingle();
      return data;
    },
  });
  return {
    uid,
    ...query,
    invalidate: () => qc.invalidateQueries({ queryKey: qk.employerProfile(uid) }),
  };
}
