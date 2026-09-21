import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

export type PublicProfile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  role: "job_seeker" | "employer" | "admin";
  headline: string | null;
  bio: string | null;
  location: string | null;
  company_name: string | null;
  industry: string | null;
  follower_count: number;
  following_count: number;
  is_following: boolean;
  is_self: boolean;
  skills: string[];
  experience: { title: string; company: string; start_date: string; end_date: string | null; is_current: boolean }[];
};

export type FollowListItem = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  role: "job_seeker" | "employer" | "admin";
  headline: string | null;
};

/** Lightweight follower/following counts for a user (own profile header). */
export function useFollowCounts(userId?: string) {
  return useQuery({
    queryKey: ["follow-counts", userId],
    enabled: !!userId,
    queryFn: async () => {
      const sb = supabase as any;
      const [followers, following] = await Promise.all([
        sb.from("follows").select("*", { count: "exact", head: true }).eq("following_id", userId),
        sb.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", userId),
      ]);
      return { followers: (followers.count as number) ?? 0, following: (following.count as number) ?? 0 };
    },
  });
}

/** Follower / following list of profile cards via follow_list(). */
export function useFollowList(userId: string | undefined, kind: "followers" | "following") {
  return useQuery({
    queryKey: ["follow-list", userId, kind],
    enabled: !!userId,
    queryFn: async (): Promise<FollowListItem[]> => {
      const { data, error } = await (supabase as any).rpc("follow_list", {
        p_user: userId!,
        p_following: kind === "following",
      });
      if (error) throw error;
      return (data as FollowListItem[]) ?? [];
    },
  });
}

/** A viewable profile card for any user, via the public_profile() RPC. */
export function usePublicProfile(userId?: string) {
  const qc = useQueryClient();
  const { userId: me } = useAuth();

  const query = useQuery({
    queryKey: ["public-profile", userId],
    enabled: !!userId,
    queryFn: async (): Promise<PublicProfile | null> => {
      // `follows`/`public_profile` aren't in the generated DB types yet; cast.
      const { data, error } = await (supabase as any).rpc("public_profile", { p_user: userId! });
      if (error) throw error;
      return (data as PublicProfile) ?? null;
    },
  });

  const setFollowing = (is_following: boolean, delta: number) =>
    qc.setQueryData<PublicProfile | null>(["public-profile", userId], (prev) =>
      prev ? { ...prev, is_following, follower_count: Math.max(0, prev.follower_count + delta) } : prev,
    );

  const toggleFollow = useMutation({
    mutationFn: async (next: boolean) => {
      if (!me || !userId) throw new Error("Not signed in");
      const follows = (supabase as any).from("follows");
      if (next) {
        const { error } = await follows.insert({ follower_id: me, following_id: userId });
        if (error) throw error;
      } else {
        const { error } = await follows.delete().eq("follower_id", me).eq("following_id", userId);
        if (error) throw error;
      }
    },
    // Optimistic: flip immediately, roll back on error.
    onMutate: (next) => {
      const prev = query.data;
      setFollowing(next, next ? 1 : -1);
      return { prev };
    },
    onError: (_e, _next, ctx) => {
      if (ctx?.prev) qc.setQueryData(["public-profile", userId], ctx.prev);
    },
    /**
     * Following someone changes TWO people's numbers, and only the other
     * person's was ever refreshed — which is why your own "Following" sat at
     * whatever it was when the app started no matter how many people you
     * followed. Your own header count, your own profile card and both follow
     * lists all come from queries that this mutation invalidates now.
     */
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["public-profile", userId] });
      qc.invalidateQueries({ queryKey: ["follow-counts", userId] });
      if (me) {
        qc.invalidateQueries({ queryKey: ["public-profile", me] });
        qc.invalidateQueries({ queryKey: ["follow-counts", me] });
      }
      qc.invalidateQueries({ queryKey: ["follow-list"] });
    },
  });

  return { ...query, toggleFollow };
}
