import { useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import type { Language } from "./translations";

/**
 * Keeps profiles.language in step with the app's language, so emails sent
 * from the server (daily job matches) arrive in the language the person uses.
 * Runs on sign-in (covering everyone who chose a language before this existed)
 * and whenever the language changes. Once per user and language per launch.
 */
export function useLanguageSync(userId: string | null, language: Language) {
  const synced = useRef<string | null>(null);
  useEffect(() => {
    if (!userId) {
      synced.current = null;
      return;
    }
    const key = `${userId}:${language}`;
    if (synced.current === key) return;
    synced.current = key;
    supabase
      .from("profiles")
      .update({ language })
      .eq("id", userId)
      .neq("language", language)
      .then(({ error }) => {
        // Best effort: the next launch tries again.
        if (error) synced.current = null;
      });
  }, [userId, language]);
}
