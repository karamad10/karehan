// Admin switches and match weights (app_settings), read server-side so a
// feature that is switched off refuses requests even from an old app build.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveWeights, type MatchWeights } from "./match-score.ts";

export type Phase2Settings = {
  cvMatchEnabled: boolean;
  quickHireEnabled: boolean;
  quickHirePaidOnly: boolean;
  weights: MatchWeights;
};

export async function phase2Settings(admin: SupabaseClient): Promise<Phase2Settings> {
  const { data } = await admin
    .from("app_settings")
    .select("key, value")
    .in("key", ["cv_match_enabled", "quick_hire_enabled", "quick_hire_paid_only", "match_weights"]);
  const map = Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  return {
    cvMatchEnabled: map.cv_match_enabled === true,
    quickHireEnabled: map.quick_hire_enabled === true,
    quickHirePaidOnly: map.quick_hire_paid_only === true,
    weights: resolveWeights(map.match_weights),
  };
}
