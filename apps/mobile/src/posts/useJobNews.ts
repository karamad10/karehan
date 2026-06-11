import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import type { JobNewsItem } from "./types";

export function useJobNews() {
  return useQuery({
    queryKey: ["job-news"],
    staleTime: 15 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("job-news", { body: {} });
      if (error) throw error;
      return ((data as { items?: JobNewsItem[] } | null)?.items ?? []) as JobNewsItem[];
    },
  });
}
