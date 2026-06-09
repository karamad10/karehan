import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import type { MessageRow } from "./messaging";

let nextMessagesChannelId = 0;

export function useConversation(applicationId?: string) {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();
  const key = useMemo(() => ["messages", applicationId] as const, [applicationId]);

  const query = useQuery({
    queryKey: key,
    enabled: !!applicationId,
    queryFn: async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("application_id", applicationId!)
        .order("created_at", { ascending: true });
      return (data ?? []) as MessageRow[];
    },
  });

  useEffect(() => {
    if (!applicationId) return;
    const channelId = ++nextMessagesChannelId;
    const channel = supabase
      .channel(`messages:${applicationId}:${channelId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `application_id=eq.${applicationId}` },
        () => qc.invalidateQueries({ queryKey: key }),
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [applicationId, key, qc]);

  useEffect(() => {
    if (!applicationId || !uid || !query.data) return;
    const hasUnread = query.data.some((m) => m.sender_id !== uid && !m.read_at);
    if (!hasUnread) return;
    void supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("application_id", applicationId)
      .neq("sender_id", uid)
      .is("read_at", null)
      .then(({ error }) => {
        if (!error) qc.invalidateQueries({ queryKey: key });
      });
  }, [applicationId, uid, query.data, key, qc]);

  async function send(body: string): Promise<{ error?: string }> {
    const text = body.trim();
    if (!text || !applicationId || !uid) return { error: "Cannot send" };
    const { error } = await supabase
      .from("messages")
      .insert({ application_id: applicationId, sender_id: uid, body: text });
    if (!error) qc.invalidateQueries({ queryKey: key });
    return { error: error?.message };
  }

  return { ...query, messages: query.data ?? [], send, uid };
}
