import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { qk } from "../lib/queryKeys";

export function useEmployerProfile() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: qk.employerProfile(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase
        .from("employer_profiles")
        .select("*")
        .eq("profile_id", uid!)
        .single();
      return data;
    },
  });
  return {
    uid,
    ...query,
    invalidate: () => qc.invalidateQueries({ queryKey: qk.employerProfile(uid) }),
  };
}
