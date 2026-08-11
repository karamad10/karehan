import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { JobFilterInput } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

export type SavedSearch = {
  id: string;
  label: string;
  keyword: string | null;
  category: string | null;
  categories: string[] | null;
  employment_type: string | null;
  employment_types: string[] | null;
  location_mode: string | null;
  location_modes: string[] | null;
  salary_min: number | null;
};

/** Turn a saved row back into the filter shape the jobs feed consumes. */
export function savedSearchToFilters(s: SavedSearch): { keyword: string; filters: JobFilterInput } {
  return {
    keyword: s.keyword ?? "",
    filters: {
      categories: s.categories?.length ? s.categories : s.category ? [s.category] : undefined,
      employmentTypes: s.employment_types?.length ? s.employment_types : s.employment_type ? [s.employment_type] : undefined,
      locationModes: s.location_modes?.length ? s.location_modes : s.location_mode ? [s.location_mode] : undefined,
      salaryMin: s.salary_min ?? undefined,
    },
  };
}

export function useSavedSearches() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const key = ["saved-searches", userId] as const;

  const query = useQuery({
    queryKey: key,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_searches")
        .select("id, label, keyword, category, categories, employment_type, employment_types, location_mode, location_modes, salary_min")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SavedSearch[];
    },
  });

  const create = useMutation({
    mutationFn: async ({ label, keyword, filters }: { label: string; keyword: string; filters: JobFilterInput }) => {
      if (!userId) return;
      const { error } = await supabase.from("saved_searches").insert({
        user_id: userId,
        label,
        keyword: keyword.trim() || null,
        category: filters.categories?.[0] ?? null,
        categories: filters.categories?.length ? filters.categories : null,
        employment_type: filters.employmentTypes?.[0] ?? null,
        employment_types: filters.employmentTypes?.length ? filters.employmentTypes : null,
        location_mode: filters.locationModes?.[0] ?? null,
        location_modes: filters.locationModes?.length ? filters.locationModes : null,
        salary_min: filters.salaryMin ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("saved_searches").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return {
    data: query.data ?? [],
    isLoading: query.isLoading,
    create: create.mutateAsync,
    isSaving: create.isPending,
    remove: remove.mutateAsync,
  };
}
