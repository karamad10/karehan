import * as SecureStore from "expo-secure-store";
import { createSupabaseClient } from "@talentsouq/shared";

// NOTE: expo-secure-store has a ~2KB per-item limit. Supabase session tokens are
// typically well under that, but if chunked storage is ever needed this adapter
// would need to be extended.
const secureStorage = {
  getItem: (k: string) => SecureStore.getItemAsync(k),
  setItem: (k: string, v: string) => SecureStore.setItemAsync(k, v),
  removeItem: (k: string) => SecureStore.deleteItemAsync(k),
};

export const supabase = createSupabaseClient({
  url: process.env.EXPO_PUBLIC_SUPABASE_URL!,
  anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  storage: secureStorage,
});
