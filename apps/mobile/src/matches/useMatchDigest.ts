import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { qk } from "../lib/queryKeys";
import type { MatchAudience, MatchResult } from "@talentsouq/shared";

export type MatchItem = {
  id: string;
  title: string;
  sub: string | null;
  score: number;
  reason: string;
  imageUri: string | null;
};

// Reads the user's most recent weekly digest and hydrates each match with live
// job/candidate details (so a job that has since closed simply drops out).
export function useMatchDigest(audience: MatchAudience) {
  const { userId } = useAuth();
  const uid = userId ?? undefined;

  return useQuery({
    queryKey: qk.matchDigest(audience, uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data: digest } = await supabase
        .from("ai_match_digests")
        .select("id, summary, matches, created_at")
        .eq("user_id", uid!)
        .eq("audience", audience)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!digest) return { summary: null as string | null, createdAt: null as string | null, items: [] as MatchItem[] };

      const results = (digest.matches as unknown as MatchResult[]) ?? [];
      const ids = results.map((r) => r.id);
      const byId = new Map<string, { title: string; sub: string | null; imageUri: string | null }>();

      if (ids.length && audience === "seeker") {
        const { data: jobs } = await supabase
          .from("jobs")
          .select("id, title, status, employer_profiles(company_name, logo_url)")
          .in("id", ids)
          .eq("status", "active");
        for (const j of jobs ?? []) {
          const emp = (j as any).employer_profiles;
          const e = Array.isArray(emp) ? emp[0] : emp;
          byId.set(j.id, { title: j.title, sub: e?.company_name ?? null, imageUri: e?.logo_url ?? null });
        }
      } else if (ids.length) {
        const [{ data: profiles }, { data: seekers }] = await Promise.all([
          supabase.from("profiles").select("id, full_name, avatar_url").in("id", ids),
          supabase.from("job_seeker_profiles").select("profile_id, headline").in("profile_id", ids),
        ]);
        const headlineById = new Map((seekers ?? []).map((s) => [s.profile_id, s.headline]));
        for (const p of profiles ?? []) {
          byId.set(p.id, { title: p.full_name ?? "Candidate", sub: headlineById.get(p.id) ?? null, imageUri: p.avatar_url ?? null });
        }
      }

      // Preserve the digest's ranked order; drop matches whose target is gone.
      const items: MatchItem[] = results
        .map((r) => {
          const hit = byId.get(r.id);
          return hit ? { id: r.id, title: hit.title, sub: hit.sub, score: r.score, reason: r.reason, imageUri: hit.imageUri } : null;
        })
        .filter((x): x is MatchItem => x !== null);

      return { summary: digest.summary as string | null, createdAt: digest.created_at as string, items };
    },
  });
}
