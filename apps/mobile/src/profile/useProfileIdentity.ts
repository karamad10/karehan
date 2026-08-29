import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

/**
 * Just the display name and avatar for the signed-in user.
 *
 * Deliberately separate from `useSeekerProfile`, which fans out across seven
 * tables to build the full profile — far too much work for a greeting, and
 * entirely wasted for employers. This is role-agnostic: both roles have a row
 * in `profiles`.
 */
export function useProfileIdentity() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;

  const query = useQuery({
    queryKey: ["profile-identity", uid],
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name,avatar_url")
        .eq("id", uid!)
        .single();
      return data ?? null;
    },
  });

  return {
    name: query.data?.full_name ?? "",
    avatarUrl: query.data?.avatar_url ?? null,
    isLoading: query.isLoading,
  };
}
