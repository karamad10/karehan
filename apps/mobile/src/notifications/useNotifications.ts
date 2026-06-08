import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

let nextNotificationsChannelId = 0;

export function useNotifications() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  const key = useMemo(() => ["notifications", uid] as const, [uid]);
  const query = useQuery({
    queryKey: key, enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("notifications").select("*").eq("user_id", uid!).order("created_at", { ascending: false }).limit(100);
      return data ?? [];
    },
  });
  useEffect(() => {
    if (!uid) return;
    const channelId = ++nextNotificationsChannelId;
    const channel = supabase.channel(`notifications:${uid}:${channelId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` },
        () => qc.invalidateQueries({ queryKey: key }))
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [key, qc, uid]);
  const unreadCount = (query.data ?? []).filter((n: any) => !n.read).length;
  async function markRead(id: string) { const { error } = await supabase.from("notifications").update({ read: true }).eq("id", id); if (!error) qc.invalidateQueries({ queryKey: key }); }
  async function markAllRead() { if (!uid) return; const { error } = await supabase.from("notifications").update({ read: true }).eq("user_id", uid).eq("read", false); if (!error) qc.invalidateQueries({ queryKey: key }); }
  return { uid, ...query, unreadCount, markRead, markAllRead };
}
