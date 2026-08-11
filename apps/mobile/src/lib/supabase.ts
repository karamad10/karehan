import { createSupabaseClient } from "@talentsouq/shared";
import { LargeSecureStore } from "./largeSecureStore";

export const supabase = createSupabaseClient({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL!,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  storage: new LargeSecureStore(),
});
