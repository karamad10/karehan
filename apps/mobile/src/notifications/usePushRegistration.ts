import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { supabase } from "../lib/supabase";
export function usePushRegistration(userId?: string | null) {
  const registeredToken = useRef<string | null>(null);
  useEffect(() => {
    if (!userId) {
      // Sign-out: best-effort delete the previously registered token.
      const token = registeredToken.current;
      if (token) {
        (async () => {
          try { await supabase.from("push_tokens").delete().eq("token", token); registeredToken.current = null; }
          catch { /* best-effort */ }
        })();
      }
      return;
    }
    if (!Device.isDevice) return;
    (async () => {
      try {
        const { status: existing } = await Notifications.getPermissionsAsync();
        let status = existing;
        if (existing !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
        if (status !== "granted") return;
        const projectId = (Constants?.expoConfig as any)?.extra?.eas?.projectId;
        const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
        if (token) {
          await supabase.from("push_tokens").upsert({ token, user_id: userId, platform: Platform.OS });
          registeredToken.current = token;
        }
      } catch { /* push unavailable (Expo Go / simulator / no projectId) — verified on a dev build */ }
    })();
  }, [userId]);
}
