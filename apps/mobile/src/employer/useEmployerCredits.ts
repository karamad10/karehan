import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CREDIT_TYPES, type CreditBalance, type CreditType, creditLabel, hasCredits,
} from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { UserError } from "../lib/userError";
import { useAuth } from "../auth/useAuth";

/**
 * Subscription & Credits (spec Section 8).
 *
 * Reads through `sync_employer_credits()` rather than selecting the table
 * directly: the RPC creates missing rows, rolls the monthly period over, and
 * re-points totals at the caller's current plan. Selecting the table would show
 * an employer who just upgraded their old allowance until something else
 * happened to write the row.
 */
export function useEmployerCredits() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["employer-credits", uid],
    enabled: !!uid,
    queryFn: async (): Promise<CreditBalance[]> => {
      const { data, error } = await supabase.rpc("sync_employer_credits");
      if (error) throw error;
      const rows = (data ?? []) as {
        credit_type: string; used: number; total: number | null;
        carried?: number | null; purchased?: number | null;
        period_start: string | null; period_end: string | null;
      }[];
      const byType = new Map(rows.map((r) => [r.credit_type, r]));
      // Always return every type in spec order, so the gauge grid never reflows
      // because one row happens to be missing server-side.
      return CREDIT_TYPES.map((credit_type) => {
        const r = byType.get(credit_type);
        return {
          credit_type,
          used: r?.used ?? 0,
          // `r ? r.total : 0`, NOT `r?.total ?? 0`. A present row with a null
          // total means unlimited; `??` would flatten that to 0, which reads as
          // a hard zero allowance and would lock Premium out of the unlimited
          // CV search it just paid for. Only a genuinely missing row is 0.
          total: r ? r.total : 0,
          // Rolled-over and purchased credits are spendable, so every gauge and
          // every "can I afford this?" check has to see them.
          carried: r?.carried ?? 0,
          purchased: r?.purchased ?? 0,
          period_start: r?.period_start ?? null,
          period_end: r?.period_end ?? null,
        };
      });
    },
  });

  const balances = query.data ?? [];
  const balanceOf = (type: CreditType): CreditBalance | undefined =>
    balances.find((b) => b.credit_type === type);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["employer-credits", uid] });

  /**
   * Spend credits. The balance check is server-side inside `consume_credit()`;
   * the client-side `hasCredits` guard below only avoids a pointless round trip
   * and must never be treated as the authority.
   */
  async function consume(type: CreditType, amount = 1) {
    if (!hasCredits(balanceOf(type), amount)) {
      throw new UserError("You don't have enough {credit} left.", { credit: creditLabel(type) }, ["credit"]);
    }
    const { error } = await supabase.rpc("consume_credit", {
      p_credit_type: type,
      p_amount: amount,
    });
    if (error) throw error;
    invalidate();
  }

  return { ...query, balances, balanceOf, consume, invalidate };
}
