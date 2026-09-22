import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { functionErrorMessage } from "../lib/functionError";
import { useOrganization } from "./useOrganization";
import { useSubscription } from "../billing/useSubscription";

export type ResponseTone = "professional" | "friendly" | "concise";
export type ResponseMode = "draft" | "auto_send";

export type ResponseSettings = {
  enabled: boolean;
  mode: ResponseMode;
  tone: ResponseTone;
  acknowledgeApplications: boolean;
  signature: string | null;
};

const DEFAULTS: ResponseSettings = {
  enabled: false,
  mode: "draft",
  tone: "professional",
  acknowledgeApplications: true,
  signature: null,
};

export type ReplySuggestion = {
  reply: string;
  intent: string;
  needsHuman: boolean;
};

/**
 * AI Response Manager (bundle spec 2.5) — Premium only.
 *
 * `hasResponseManager` comes from the tier, so the UI can render the upsell
 * without a round trip. It is NOT the authority: the settings table has a
 * Premium trigger on it and the edge function re-checks the live tier before
 * generating, so a stale client cannot switch the feature on for a Basic org.
 */
export function useResponseManager() {
  // `ai_response_settings` is keyed on the organization id, not on the person
  // who opened the screen. An invited admin read nobody's row and was told the
  // feature was switched off while it was running for the rest of the company.
  const { organizationId } = useOrganization();
  const { hasResponseManager } = useSubscription();
  const qc = useQueryClient();
  const key = ["ai-response-settings", organizationId];

  const query = useQuery({
    queryKey: key,
    enabled: !!organizationId,
    queryFn: async (): Promise<ResponseSettings> => {
      const { data, error } = await supabase
        .from("ai_response_settings")
        .select("enabled, mode, tone, acknowledge_applications, signature")
        .eq("organization_id", organizationId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return DEFAULTS;
      return {
        enabled: data.enabled,
        mode: data.mode as ResponseMode,
        tone: data.tone as ResponseTone,
        acknowledgeApplications: data.acknowledge_applications,
        signature: data.signature,
      };
    },
  });

  const save = useMutation({
    mutationFn: async (patch: Partial<ResponseSettings>) => {
      if (!organizationId) throw new Error("You must belong to a company to use this.");
      const next = { ...(query.data ?? DEFAULTS), ...patch };
      const { error } = await supabase.from("ai_response_settings").upsert({
        organization_id: organizationId,
        enabled: next.enabled,
        mode: next.mode,
        tone: next.tone,
        acknowledge_applications: next.acknowledgeApplications,
        signature: next.signature,
      });
      if (error) throw error;
      return next;
    },
    onSuccess: (next) => {
      qc.setQueryData(key, next);
    },
  });

  const [suggesting, setSuggesting] = useState(false);

  /** Draft a reply for a thread. Never sends — the recruiter does. */
  async function suggestReply(threadId: string): Promise<ReplySuggestion> {
    setSuggesting(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-response-manager", {
        body: { action: "suggest_reply", threadId },
      });
      // The function answers 403/409 with a reason ("switched off", "Premium
      // feature"); invoke() would otherwise report only "non-2xx status code".
      if (error) throw new Error(await functionErrorMessage(error));
      const payload = data as { error?: string } & ReplySuggestion;
      if (payload?.error) throw new Error(payload.error);
      return { reply: payload.reply, intent: payload.intent, needsHuman: !!payload.needsHuman };
    } finally {
      setSuggesting(false);
    }
  }

  return {
    ...query,
    settings: query.data ?? DEFAULTS,
    available: hasResponseManager,
    save,
    suggestReply,
    suggesting,
  };
}
