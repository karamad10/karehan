import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

/**
 * Reporting and blocking (App Store guideline 1.2).
 *
 * The database does the enforcing (migration 20261209090000): a block hides the
 * other person's posts and conversations both ways and refuses new messages;
 * a report lands in the admin's Reports queue, and three reports on one post
 * hide it straight away.
 */
import { type ReportReason, type ReportTarget } from "./reasons";

export { REPORT_REASONS, type ReportReason, type ReportTarget } from "./reasons";

const blocksKey = (uid?: string | null) => ["user-blocks", uid];

/** Everyone the signed-in user has blocked, newest first, with their names. */
export function useBlockedUsers() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: blocksKey(userId),
    enabled: !!userId,
    queryFn: async () => {
      // Through an RPC: profiles RLS hides most people's names from each other.
      const { data, error } = await supabase.rpc("my_blocked_users");
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        avatarUrl: r.avatar_url,
        role: r.role as string | null,
        blockedAt: r.blocked_at,
      }));
    },
  });
}

export function useSafety() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const blocked = useBlockedUsers();

  // Whatever a block or unblock changes: the feed, conversations, the list.
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["user-blocks"] }),
      qc.invalidateQueries({ queryKey: ["posts-feed"] }),
      qc.invalidateQueries({ queryKey: ["message-threads"] }),
      qc.invalidateQueries({ queryKey: ["message-thread"] }),
    ]);

  const report = useMutation({
    mutationFn: async (v: { type: ReportTarget; id: string; reason: ReportReason; details?: string }) => {
      const { error } = await supabase.rpc("report_content", {
        p_target_type: v.type,
        p_target_id: v.id,
        p_reason: v.reason,
        p_details: v.details ?? undefined,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["posts-feed"] }),
  });

  const block = useMutation({
    mutationFn: async (otherId: string) => {
      const { error } = await supabase.from("user_blocks").insert({ blocker_id: userId!, blocked_id: otherId });
      // Already blocked is fine.
      if (error && error.code !== "23505") throw error;
    },
    onSuccess: refresh,
  });

  const unblock = useMutation({
    mutationFn: async (otherId: string) => {
      const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", userId!).eq("blocked_id", otherId);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const isBlocked = (otherId?: string | null) => !!otherId && (blocked.data ?? []).some((b) => b.id === otherId);

  return { report, block, unblock, isBlocked, blocked };
}
