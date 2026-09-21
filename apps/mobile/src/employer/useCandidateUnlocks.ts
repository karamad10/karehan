import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useOrganization } from "./useOrganization";

/**
 * Which candidates this organization has already unlocked.
 *
 * An unlock is permanent and belongs to the organization, not to the recruiter
 * who paid for it: a colleague re-opening the same profile must not be charged
 * again. The server enforces exactly that — `unlock_candidate()` returns false
 * and charges nothing for a candidate already on the list — so this query is
 * only here to decide what the button says.
 */
export function useCandidateUnlocks() {
  const { organizationId } = useOrganization();
  const orgId = organizationId ?? undefined;
  const qc = useQueryClient();
  const key = ["candidate-unlocks", orgId];

  const query = useQuery({
    queryKey: key,
    enabled: !!orgId,
    // Unlocks only change when this device buys one, and the mutation below
    // updates the cache itself.
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from("candidate_unlocks")
        .select("seeker_id")
        .eq("employer_id", orgId!);
      if (error) throw error;
      return (data ?? []).map((row) => row.seeker_id as string);
    },
  });

  const unlocked = new Set(query.data ?? []);

  const unlock = useMutation({
    mutationFn: async (seekerId: string) => {
      const { data, error } = await supabase.rpc("unlock_candidate", { p_seeker: seekerId });
      if (error) throw error;
      // true when this call spent a credit; false when it was already unlocked.
      return { seekerId, charged: data === true };
    },
    onSuccess: ({ seekerId }) => {
      qc.setQueryData<string[]>(key, (prev) => (prev?.includes(seekerId) ? prev : [...(prev ?? []), seekerId]));
      // The spend moves a balance, so the gauges are stale now.
      qc.invalidateQueries({ queryKey: ["employer-credits"] });
    },
  });

  return {
    ...query,
    isUnlocked: (seekerId: string) => unlocked.has(seekerId),
    unlock: unlock.mutateAsync,
    unlockingId: unlock.isPending ? (unlock.variables as string | undefined) : undefined,
  };
}
