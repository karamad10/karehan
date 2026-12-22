import { Alert } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { JOB_CARD_COLUMNS } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { mapCompany } from "./jobRow";
import { useI18n } from "../i18n/useI18n";
import { errorText } from "../lib/userError";

/** The shape `toggle` needs: enough of a job row to render it while the insert is in flight. */
type BookmarkableJob = { id: string; [key: string]: any };

export function useBookmarks() {
  const i18n = useI18n();
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  const queryKey = ["bookmarks", uid] as const;
  const query = useQuery({
    queryKey, enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("job_bookmarks").select(`job_id, jobs(${JOB_CARD_COLUMNS}, employer_profiles(company_name, logo_url, is_featured_employer))`).eq("seeker_id", uid!);
      // The error was swallowed, so a failed read looked identical to "you have
      // saved nothing" — an empty Saved tab with no way to tell the difference
      // and no retry. Throwing lets the screens show their error state.
      if (error) throw error;
      return (data ?? []).map((b) => ({ ...b.jobs, company: mapCompany(b.jobs?.employer_profiles ?? null) }));
    },
  });
  const ids = new Set((query.data ?? []).map((j) => j.id));
  const isBookmarked = (jobId: string) => ids.has(jobId);

  /**
   * Save or unsave a job.
   *
   * Writes to the cache first. The bookmark icon is driven by this list, so
   * awaiting the round-trip before updating it meant the icon sat unchanged for
   * as long as the network took — you could not tell a saved job from an
   * unsaved one without opening the Saved tab to check. The server write still
   * decides: if it fails, the snapshot is put back and the icon returns to
   * where it was.
   *
   * Takes the job rather than its id so the optimistic row is a real, rendered
   * card in the Saved tab rather than a placeholder.
   */
  async function toggle(job: BookmarkableJob | string) {
    if (!uid) return;
    const jobId = typeof job === "string" ? job : job.id;
    const saved = ids.has(jobId);
    const previous = query.data;

    qc.setQueryData<any[]>(queryKey, (current) => {
      const list = current ?? [];
      if (saved) return list.filter((j) => j.id !== jobId);
      if (typeof job === "string") return list;
      return [{ ...job }, ...list];
    });

    const { error } = saved
      ? await supabase.from("job_bookmarks").delete().eq("seeker_id", uid).eq("job_id", jobId)
      : await supabase.from("job_bookmarks").insert({ seeker_id: uid, job_id: jobId });

    if (error) {
      if (previous) qc.setQueryData(queryKey, previous);
      Alert.alert(
        i18n.t(saved ? "Couldn't remove this job" : "Couldn't save this job"),
        errorText(error, i18n.t, "Please check your connection and try again."),
      );
      return;
    }
    qc.invalidateQueries({ queryKey });
  }
  return { ...query, isBookmarked, toggle };
}
