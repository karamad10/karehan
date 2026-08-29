import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useOrganization } from "./useOrganization";

export type CandidateSearch = {
  id: string;
  label: string;
  filters: Record<string, unknown>;
  created_at: string;
};

export type CvFolder = { id: string; name: string; created_at: string; count: number };

/** Saved candidate searches (spec Section 1) — org-scoped, not per-user. */
export function useCandidateSearches() {
  const { organizationId } = useOrganization();
  const qc = useQueryClient();
  const key = ["candidate-searches", organizationId];

  const query = useQuery({
    queryKey: key,
    enabled: !!organizationId,
    queryFn: async (): Promise<CandidateSearch[]> => {
      const { data, error } = await supabase
        .from("candidate_searches")
        .select("id, label, filters, created_at")
        .eq("organization_id", organizationId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as CandidateSearch[];
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: key });

  async function save(label: string, filters: Record<string, unknown>) {
    if (!organizationId) throw new Error("No organization.");
    const { error } = await supabase.from("candidate_searches").insert({
      organization_id: organizationId,
      label: label.trim(),
      // The filter set is stored as JSONB; the generated Json type is structural.
      filters: filters as never,
    });
    if (error) throw error;
    invalidate();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("candidate_searches").delete().eq("id", id);
    if (error) throw error;
    invalidate();
  }

  return { ...query, searches: query.data ?? [], save, remove, invalidate };
}

/** CV folders (spec Section 1). Shortlists of people, not of applications. */
export function useCvFolders() {
  const { organizationId } = useOrganization();
  const qc = useQueryClient();
  const key = ["cv-folders", organizationId];

  const query = useQuery({
    queryKey: key,
    enabled: !!organizationId,
    queryFn: async (): Promise<CvFolder[]> => {
      const { data, error } = await supabase
        .from("cv_folders")
        .select("id, name, created_at, cv_folder_items(count)")
        .eq("organization_id", organizationId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((f: any) => ({
        id: f.id, name: f.name, created_at: f.created_at,
        count: f.cv_folder_items?.[0]?.count ?? 0,
      }));
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["cv-folder-items"] });
  };

  async function createFolder(name: string) {
    if (!organizationId) throw new Error("No organization.");
    const { data, error } = await supabase
      .from("cv_folders")
      .insert({ organization_id: organizationId, name: name.trim() })
      .select("id")
      .single();
    if (error) throw error;
    invalidate();
    return data.id as string;
  }

  async function removeFolder(id: string) {
    const { error } = await supabase.from("cv_folders").delete().eq("id", id);
    if (error) throw error;
    invalidate();
  }

  async function addCandidate(folderId: string, seekerId: string) {
    const { error } = await supabase
      .from("cv_folder_items")
      .upsert({ folder_id: folderId, seeker_id: seekerId }, { onConflict: "folder_id,seeker_id" });
    if (error) throw error;
    invalidate();
  }

  async function removeCandidate(folderId: string, seekerId: string) {
    const { error } = await supabase
      .from("cv_folder_items").delete()
      .eq("folder_id", folderId).eq("seeker_id", seekerId);
    if (error) throw error;
    invalidate();
  }

  return {
    ...query, folders: query.data ?? [],
    createFolder, removeFolder, addCandidate, removeCandidate, invalidate,
  };
}

/** The people inside one folder. */
export function useCvFolderItems(folderId?: string) {
  return useQuery({
    queryKey: ["cv-folder-items", folderId],
    enabled: !!folderId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cv_folder_items")
        // `cv_folder_items` has TWO foreign keys to `profiles` (seeker_id and
        // added_by), so an unqualified `profiles(...)` embed is ambiguous
        // (PGRST201). And there is no FK to `job_seeker_profiles` at all, so it
        // cannot be embedded directly (PGRST200) — reach it through profiles.
        .select(
          "seeker_id, note, created_at, " +
            "profiles!cv_folder_items_seeker_id_fkey(full_name, avatar_url, job_seeker_profiles(headline))",
        )
        .eq("folder_id", folderId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((r: any) => ({
        seeker_id: r.seeker_id,
        note: r.note,
        name: r.profiles?.full_name ?? null,
        avatar_url: r.profiles?.avatar_url ?? null,
        headline: r.profiles?.job_seeker_profiles?.headline ?? null,
      }));
    },
  });
}
