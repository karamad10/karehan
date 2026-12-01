import { useMemo, useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "../lib/supabase";
import { useI18n } from "../i18n/useI18n";
import { functionErrorMessage, isQuotaExhausted } from "../lib/functionError";
import { errorText } from "../lib/userError";
import { useInvites } from "../invites/useInvites";
import { useCvFolders } from "./useTalentSearch";
import { useCandidateUnlocks } from "./useCandidateUnlocks";

type Candidate = { id: string; name: string };
type Pending = { type: "invite" | "folder" | "cv"; seekerId: string } | null;

/**
 * What an employer can do with a candidate in a result list: open the profile
 * (unlocking it the first time), open the CV, invite them to a job, file them
 * in a CV folder. Same server calls and the same credit rules as Find
 * candidates: the unlock and the CV view are charged server-side, so a list
 * here can never get around the plan's allowances.
 */
export function useCandidateActions() {
  const i18n = useI18n();
  const router = useRouter();
  const unlocks = useCandidateUnlocks();
  const { sent, sendInvite } = useInvites();
  const folders = useCvFolders();
  const [pending, setPending] = useState<Pending>(null);
  const [cvProblem, setCvProblem] = useState<{ seekerId: string; message: string } | null>(null);
  const [folderCandidate, setFolderCandidate] = useState<Candidate | null>(null);

  const invitedKey = useMemo(
    () => new Set((sent.data ?? []).map((i: { job_id: string; seeker_id: string }) => `${i.job_id}:${i.seeker_id}`)),
    [sent.data],
  );

  const openProfile = async (c: Candidate) => {
    try {
      if (!unlocks.isUnlocked(c.id)) await unlocks.unlock(c.id);
      router.push({ pathname: "/(employer)/user", params: { id: c.id } });
    } catch (e) {
      if (isQuotaExhausted(e)) {
        Alert.alert(i18n.t("Candidate unlocks used up"), i18n.t("You've unlocked every candidate your plan includes for this period."));
        return;
      }
      Alert.alert(i18n.t("Couldn't open the profile"), await functionErrorMessage(e));
    }
  };

  const openCv = async (c: Candidate) => {
    setCvProblem(null);
    setPending({ type: "cv", seekerId: c.id });
    try {
      const { data, error } = await supabase.functions.invoke("cv-access", { body: { seekerId: c.id } });
      if (error) {
        if (isQuotaExhausted(error)) {
          setCvProblem({ seekerId: c.id, message: i18n.t("You've used every CV view in your plan for this period.") });
          return;
        }
        throw new Error(await functionErrorMessage(error));
      }
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error(i18n.t("This candidate hasn't uploaded a CV."));
      await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      setCvProblem({ seekerId: c.id, message: errorText(e, i18n.t) });
    } finally {
      setPending(null);
    }
  };

  const invite = async (c: Candidate, jobId: string | undefined) => {
    if (!jobId) {
      Alert.alert(i18n.t("Pick a job first"), i18n.t("Post or select an active job to invite candidates to."));
      return;
    }
    setPending({ type: "invite", seekerId: c.id });
    try {
      const { error } = await sendInvite(jobId, c.id, "");
      if (error === "already-invited") Alert.alert(i18n.t("Already invited"), i18n.t("You've already invited this candidate to that job."));
      else if (error) Alert.alert(i18n.t("Couldn't send invite"), error);
      else Alert.alert(i18n.t("Invite sent"), i18n.t("We've notified the candidate."));
    } finally {
      setPending(null);
    }
  };

  const chooseFolder = (c: Candidate) => {
    if (folders.folders.length) setFolderCandidate(c);
    else Alert.alert(i18n.t("No folders yet"), i18n.t("Create a CV folder first."));
  };

  const addToFolder = async (folderId: string) => {
    const c = folderCandidate;
    setFolderCandidate(null);
    if (!c) return;
    setPending({ type: "folder", seekerId: c.id });
    try {
      await folders.addCandidate(folderId, c.id);
      Alert.alert(i18n.t("Added to folder"), c.name);
    } catch (e) {
      Alert.alert(i18n.t("Couldn't add candidate"), errorText(e, i18n.t));
    } finally {
      setPending(null);
    }
  };

  return {
    unlocks,
    folders,
    pending,
    cvProblem,
    folderCandidate,
    closeFolderPicker: () => setFolderCandidate(null),
    isInvited: (jobId: string | undefined, seekerId: string) => !!jobId && invitedKey.has(`${jobId}:${seekerId}`),
    openProfile,
    openCv,
    invite,
    chooseFolder,
    addToFolder,
  };
}
