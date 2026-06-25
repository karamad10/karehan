import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type TalentSouqClient = SupabaseClient<Database>;

export type CreateClientOptions = {
  url: string;
  anonKey: string;
  /** Platform storage adapter (e.g. expo-secure-store on device). */
  storage?: {
    getItem: (k: string) => Promise<string | null>;
    setItem: (k: string, v: string) => Promise<void>;
    removeItem: (k: string) => Promise<void>;
  };
};

export function createSupabaseClient(opts: CreateClientOptions): TalentSouqClient {
  return createClient<Database>(opts.url, opts.anonKey, {
    auth: {
      storage: opts.storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}
