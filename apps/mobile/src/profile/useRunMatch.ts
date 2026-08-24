import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { qk } from "../lib/queryKeys";
import type { MatchAudience } from "@talentsouq/shared";

export type RunResult =
  | { status: "ok"; ran: boolean; empty?: boolean; matches?: unknown[]; nextAvailableAt?: string }
  | { status: "rate_limited"; nextAvailableAt?: string }
  | { status: "not_set_up" }
  | { status: "error" };

// "Show me jobs now" — runs the matcher on demand (server enforces 1 run / 7
// days). Returns a structured result so the UI can show the cooldown or the
// fresh matches, rather than throwing on the expected 429.
export function useRunMatch(audience: MatchAudience) {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  return useMutation<RunResult>({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("ai-run-match", { body: { audience } });
      if (error) {
        // Read the structured error body (429 rate_limited / 400 not_set_up).
        const ctx = (error as { context?: { json?: () => Promise<Record<string, unknown>> } }).context;
        const body = ctx?.json ? await ctx.json().catch(() => null) : null;
        if (body?.error === "rate_limited") return { status: "rate_limited", nextAvailableAt: body.nextAvailableAt as string };
        if (body?.error === "not_set_up") return { status: "not_set_up" };
        return { status: "error" };
      }
      const d = data as { ran?: boolean; empty?: boolean; matches?: unknown[]; nextAvailableAt?: string };
      return { status: "ok", ran: !!d.ran, empty: d.empty, matches: d.matches, nextAvailableAt: d.nextAvailableAt };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.matchDigest(audience, uid) });
      qc.invalidateQueries({ queryKey: qk.matchIntent(audience, uid) });
    },
  });
}
