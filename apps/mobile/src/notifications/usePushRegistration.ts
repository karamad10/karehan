import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { supabase } from "../lib/supabase";

/** Set once the user taps "Not now" on the push explanation; never auto-asked again after. */
export const PUSH_PROMPT_DISMISSED_KEY = "talentsouq.pushPromptDismissed";

async function registerPushToken(userId: string): Promise<string | null> {
  const projectId = (Constants?.expoConfig as any)?.extra?.eas?.projectId;
  const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  if (!token) return null;
  await supabase.from("push_tokens").upsert({ token, user_id: userId, platform: Platform.OS });
  return token;
}

/**
 * Ask for push permission because the user just asked for push (the
 * notification-settings switch), and register the device if granted. This is
 * the one path that may prompt after "Not now": it is the user's own action.
 */
export async function enablePushNotifications(userId: string): Promise<boolean> {
  if (!Device.isDevice) return false;
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return false;
    await registerPushToken(userId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers this device for push.
 *
 * It used to call `requestPermissionsAsync` the moment a session existed: a
 * system dialog on first launch, before the user had seen a single screen or
 * any reason to say yes (report RPT-2026-014 §7). Now:
 *
 * - already granted → register silently;
 * - never asked, and `mayAsk` (onboarding is done) → expose `needsPrompt`, so
 *   the app can explain what push is for before the system asks;
 * - "Not now" → remembered, never asked automatically again. The settings
 *   switch (`enablePushNotifications`) still works.
 */
export function usePushRegistration(userId?: string | null, { mayAsk = false }: { mayAsk?: boolean } = {}) {
  const registeredToken = useRef<string | null>(null);
  const [needsPrompt, setNeedsPrompt] = useState(false);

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
    let cancelled = false;
    (async () => {
      try {
        const { status, canAskAgain } = await Notifications.getPermissionsAsync();
        if (status === "granted") {
          registeredToken.current = await registerPushToken(userId);
          return;
        }
        if (status !== "undetermined" || canAskAgain === false || !mayAsk) return;
        // A failed read just means we ask again next session.
        const dismissed = await SecureStore.getItemAsync(PUSH_PROMPT_DISMISSED_KEY).catch(() => null);
        if (!cancelled && dismissed !== "1") setNeedsPrompt(true);
      } catch { /* push unavailable (Expo Go / simulator / no projectId) — verified on a dev build */ }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, mayAsk]);

  /** "Turn on notifications": the one system prompt, then register if granted. */
  const accept = useCallback(async () => {
    setNeedsPrompt(false);
    if (!userId) return;
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status === "granted") registeredToken.current = await registerPushToken(userId);
    } catch { /* best-effort */ }
  }, [userId]);

  /** "Not now": remembered on the device; a failed write only means we ask next session. */
  const dismiss = useCallback(async () => {
    setNeedsPrompt(false);
    try {
      await SecureStore.setItemAsync(PUSH_PROMPT_DISMISSED_KEY, "1");
    } catch { /* ignored */ }
  }, []);

  // Signed out, there is nobody to register for — derived, not reset in the effect.
  return { needsPrompt: needsPrompt && !!userId, accept, dismiss };
}
