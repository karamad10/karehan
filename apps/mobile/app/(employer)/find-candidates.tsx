import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, View, Pressable } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import {
  CANDIDATE_SORTS,
  CANDIDATE_SORT_LABELS,
  countCandidateFilters,
  VISA_STATUS_LABELS,
  type CandidateSort,
  formatHeadline,
  formatLocation,
} from "@talentsouq/shared";
import { Avatar, Button, ChoiceRow, EmptyState, ErrorState, FormNotice, FormSection, Icon, Input, PageTitle, SearchSelectModal, SettingsRow, Sheet, type SheetAction, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { supabase } from "../../src/lib/supabase";
import { useDebouncedValue } from "../../src/lib/useDebouncedValue";
import { functionErrorMessage, isQuotaExhausted } from "../../src/lib/functionError";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useSeekerDirectory, rankSeekers, scoreSeekers, type DirectorySeeker } from "../../src/invites/useSeekerDirectory";
import { useCandidateFilters } from "../../src/invites/CandidateFiltersContext";
import { useInvites } from "../../src/invites/useInvites";
import { useRouter } from "expo-router";
import { useCvFolders } from "../../src/employer/useTalentSearch";
import { useCandidateUnlocks } from "../../src/employer/useCandidateUnlocks";
import { errorText } from "../../src/lib/userError";
import { inAppPurchases } from "../../src/billing/purchases";
import { useQuickHireSettings } from "../../src/lib/useAppSettings";
import { useSubscription } from "../../src/billing/useSubscription";

export default function FindCandidates() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { filters, setFilters } = useCandidateFilters();
  const [term, setTerm] = useState("");
  // Every distinct keyword is a distinct search, and a search costs a CV-search
  // credit. Passing the raw input through billed one credit PER KEYSTROKE —
  // typing "accountant" cost ten of the two thousand a Basic bundle includes.
  const searchTerm = useDebouncedValue(term, 600);
  const [jobId, setJobId] = useState<string | undefined>();
  const [folderCandidate, setFolderCandidate] = useState<DirectorySeeker | null>(null);
  const [pendingAction, setPendingAction] = useState<{ type: "invite" | "folder" | "cv"; seekerId: string } | null>(null);
  // Why a CV would not open, shown on the candidate it belongs to. One at a
  // time: the employer is acting on one candidate when it happens.
  const [cvProblem, setCvProblem] = useState<{ seekerId: string; message: string } | null>(null);
  const directory = useSeekerDirectory({ ...filters, keyword: searchTerm });
  const { data: jobs } = useEmployerJobs();
  const { sent, sendInvite } = useInvites();
  const folders = useCvFolders();
  // A candidate's full profile costs one CV-summary credit, once, for the whole
  // organization. Until this shipped, `cv_summary` was an allowance both specs
  // sell that metered nothing at all.
  const unlocks = useCandidateUnlocks();
  const quickHire = useQuickHireSettings();
  const { plan } = useSubscription();
  const showQuickHire = quickHire.enabled && !(quickHire.paidOnly && plan === "free");

  const activeJobs = (jobs ?? []).filter((j: any) => j.status === "active");
  const selectedJob = jobId ?? activeJobs[0]?.id;
  const selectedJobLocation = activeJobs.find((j: any) => j.id === selectedJob)?.location_text ?? null;
  const sort: CandidateSort = filters.sort ?? "most_recent";
  const filterCount = countCandidateFilters(filters);

  // Skills of the selected job, used to rank candidates by fit.
  const jobSkills = useQuery({
    queryKey: ["job-skill-names", selectedJob],
    enabled: !!selectedJob,
    queryFn: async () => {
      const { data, error } = await supabase.from("job_skills").select("skills(name)").eq("job_id", selectedJob!);
      if (error) throw error;
      return (data ?? []).map((r: any) => r.skills?.name).filter(Boolean) as string[];
    },
  });

  // The search RPC charges a CV-search credit, so "out of allowance" is a
  // distinct outcome from a failure and gets its own empty state.
  const searchQuotaSpent = directory.isError && isQuotaExhausted(directory.error);

  const rows = (directory.data?.pages.flat() ?? []) as DirectorySeeker[];
  // "Most relevant" re-sorts by job fit; every other sort keeps the server order.
  const results =
    sort === "most_relevant"
      ? rankSeekers(rows, jobSkills.data ?? [], selectedJobLocation)
      : scoreSeekers(rows, jobSkills.data ?? [], selectedJobLocation);

  const invitedKey = useMemo(
    () => new Set((sent.data ?? []).map((i: any) => `${i.job_id}:${i.seeker_id}`)),
    [sent.data],
  );

  /**
   * Open a candidate's CV, spending one CV-view credit.
   *
   * Goes through the `cv-access` function rather than signing the storage URL
   * here: that function charges the credit and mints the URL in one step, so
   * the quota the bundle sells cannot be sidestepped by signing directly. A 402
   * means the yearly allowance is spent.
   */
  const openCv = async (seeker: DirectorySeeker) => {
    setCvProblem(null);
    setPendingAction({ type: "cv", seekerId: seeker.id });
    try {
      const { data, error } = await supabase.functions.invoke("cv-access", {
        body: { seekerId: seeker.id },
      });
      if (error) {
        // "Your allowance is spent" is not a fault and has its own answer.
        if (isQuotaExhausted(error)) {
          setCvProblem({
            seekerId: seeker.id,
            message: i18n.t("You've used every CV view in your plan for this period."),
          });
          return;
        }
        throw new Error(await functionErrorMessage(error));
      }
      const url = (data as { url?: string } | null)?.url;
      if (!url) throw new Error(i18n.t("This candidate hasn't uploaded a CV."));
      await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      // Inline, on the candidate it concerns — not a modal.
      //
      // The alert interrupted the list, covered the candidate it was about, and
      // had to be dismissed before the next one could be tried. The function's
      // own reason ("this candidate's CV file is missing. You have not been
      // charged") is worth reading, and it belongs on the card.
      setCvProblem({
        seekerId: seeker.id,
        message: errorText(e, i18n.t),
      });
    } finally { setPendingAction(null); }
  };

  const invite = async (seeker: DirectorySeeker) => {
    if (!selectedJob) {
      Alert.alert(i18n.t("Pick a job first"), i18n.t("Post or select an active job to invite candidates to."));
      return;
    }
    setPendingAction({ type: "invite", seekerId: seeker.id });
    try {
      const { error } = await sendInvite(selectedJob, seeker.id, "");
      if (error === "already-invited") Alert.alert(i18n.t("Already invited"), i18n.t("You've already invited this candidate to that job."));
      else if (error) Alert.alert(i18n.t("Couldn't send invite"), error);
      else Alert.alert(i18n.t("Invite sent"), i18n.t("We've notified the candidate."));
    } finally { setPendingAction(null); }
  };

  /**
   * Open a candidate's full profile, unlocking it the first time.
   *
   * The charge is server-side and idempotent, so a double tap cannot pay twice
   * and a colleague opening the same profile pays nothing.
   */
  const openProfile = async (seeker: DirectorySeeker) => {
    try {
      if (!unlocks.isUnlocked(seeker.id)) await unlocks.unlock(seeker.id);
      router.push({ pathname: "/(employer)/user", params: { id: seeker.id } });
    } catch (e) {
      if (isQuotaExhausted(e)) {
        Alert.alert(
          i18n.t("Candidate unlocks used up"),
          i18n.t("You've unlocked every candidate your plan includes for this period."),
        );
        return;
      }
      Alert.alert(i18n.t("Couldn't open the profile"), await functionErrorMessage(e));
    }
  };

  const addToFolder = async (folderId: string) => {
    const candidate = folderCandidate;
    setFolderCandidate(null);
    if (!candidate) return;
    setPendingAction({ type: "folder", seekerId: candidate.id });
    try {
      await folders.addCandidate(folderId, candidate.id);
      Alert.alert(i18n.t("Added to folder"), candidate.name);
    } catch (error) {
      Alert.alert(i18n.t("Couldn't add candidate"), errorText(error, i18n.t));
    } finally { setPendingAction(null); }
  };

  const [sortOpen, setSortOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<DirectorySeeker | null>(null);
  const [jobOpen, setJobOpen] = useState(false);
  const selectedJobTitle = activeJobs.find((j: any) => j.id === selectedJob)?.title as string | undefined;
  const header = (
    <View style={{ gap: t.spacing.md, marginBottom: t.spacing.sm }}>
      <PageTitle title="Find candidates" eyebrow="Talent" />
      <Input label="Search candidates" icon="search" placeholder="Title, field or location" value={term} onChangeText={setTerm} autoCapitalize="none" returnKeyType="search" />
      {/* Sorting, the job to invite to and the filters, as three summary rows
          on one card instead of two walls of outlined chips. */}
      <FormSection>
        <ChoiceRow label="Sort by" value={i18n.t(CANDIDATE_SORT_LABELS[sort])} onPress={() => setSortOpen(true)} />
        {activeJobs.length ? (
          <ChoiceRow label="Invite to" value={selectedJobTitle} placeholder="Choose a job" onPress={() => setJobOpen(true)} />
        ) : (
          <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{i18n.t("Post an active job to start inviting candidates.")}</Text>
        )}
        <ChoiceRow
          label="Filters"
          value={filterCount ? i18n.t(filterCount === 1 ? "1 active" : "{count} active", { count: filterCount }) : null}
          placeholder="None"
          onPress={() => router.push("/(employer)/candidate-filters")}
        />
      </FormSection>
      {showQuickHire ? (
        <SettingsRow icon="ai" label="Quick Hire" note="Rank candidates for a role in four answers" onPress={() => router.push("/(employer)/quick-hire")} />
      ) : null}
      {results.length ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {i18n.t(results.length === 1 ? "1 candidate" : "{count} candidates", { count: results.length })}
        </Text>
      ) : null}
      <SearchSelectModal
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        title={i18n.t("Sort by")}
        options={CANDIDATE_SORTS.map((x) => ({ value: x, label: i18n.t(CANDIDATE_SORT_LABELS[x]) }))}
        selected={[sort]}
        onSelect={(v) => setFilters({ ...filters, sort: v as typeof sort })}
      />
      <SearchSelectModal
        visible={jobOpen}
        onClose={() => setJobOpen(false)}
        title={i18n.t("Invite to")}
        options={activeJobs.map((j: any) => ({ value: j.id, label: j.title }))}
        selected={selectedJob ? [selectedJob] : []}
        onSelect={setJobId}
        searchPlaceholder="Search jobs"
      />
    </View>
  );



  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <Animated.FlatList
        itemLayoutAnimation={LinearTransition.springify().mass(0.5).damping(18).stiffness(160)}
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xxl }}
        data={results}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (directory.hasNextPage && !directory.isFetchingNextPage) directory.fetchNextPage();
        }}
        ListFooterComponent={
          directory.isFetchingNextPage ? <ActivityIndicator color={t.color.primary} style={{ paddingVertical: t.spacing.md }} /> : null
        }
        ListEmptyComponent={
          directory.isLoading ? <SkeletonList count={4} />
            // Running out of search credits is not a fault, and a "Try again"
            // button cannot fix it — say what happened and point at the plan.
            : searchQuotaSpent ? (
              <View style={{ gap: t.spacing.md }}>
                <EmptyState
                  icon="premium"
                  title="CV searches used up"
                  body="You've used every CV search in your plan for this period."
                />
                {inAppPurchases() ? <Button label="See plans" onPress={() => router.push("/(employer)/billing")} /> : null}
              </View>
            )
            : directory.isError ? <ErrorState onRetry={directory.refetch} />
            : <EmptyState icon="people" title="No candidates found" body="Try adjusting or clearing your filters." />
        }
        renderItem={({ item: s }) => {
          const invited = selectedJob ? invitedKey.has(`${selectedJob}:${s.id}`) : false;
          const unlocked = unlocks.isUnlocked(s.id);
          const facts = [
            s.location ? formatLocation(s.location) : null,
            s.totalExperienceYears != null ? i18n.t("{years} yrs", { years: s.totalExperienceYears }) : null,
            s.visaStatus ? i18n.t(VISA_STATUS_LABELS[s.visaStatus as keyof typeof VISA_STATUS_LABELS]) : null,
          ].filter(Boolean).join(" · ");
          const skills = s.skills.slice(0, 3).join(", ") + (s.skills.length > 3 ? ` +${s.skills.length - 3}` : "");
          const inviting = pendingAction?.type === "invite" && pendingAction.seekerId === s.id;
          return (
            <View>
              {/* A candidate is a quiet card: who, what, where, then their
                  skills as a line of text. The whole card opens the actions;
                  the one thing done most, Invite, has its own round button. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={s.name}
                onPress={() => setMenuFor(s)}
                style={({ pressed }) => ({
                  backgroundColor: t.color.surface,
                  borderColor: t.color.line,
                  borderWidth: t.card.borderWidth,
                  borderRadius: t.radius.lg,
                  padding: t.spacing.md,
                  flexDirection: i18n.isRTL ? "row-reverse" : "row",
                  gap: t.spacing.ms,
                  opacity: pressed ? 0.9 : 1,
                  ...t.card.shadow,
                })}
              >
                <Avatar uri={s.avatarUrl} monogram={(s.name[0] ?? "C").toUpperCase()} size={44} />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 6 }}>
                    <Text raw numberOfLines={1} style={{ flexShrink: 1, fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
                      {s.name}
                    </Text>
                    {!unlocked ? <Icon name="lock" size={12} color={t.color.subtle} /> : null}
                  </View>
                  {s.headline ? (
                    <Text raw numberOfLines={1} style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
                      {formatHeadline(s.headline)}
                    </Text>
                  ) : null}
                  {facts ? (
                    <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
                      {facts}
                    </Text>
                  ) : null}
                  {skills ? (
                    <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro, marginTop: 4 }}>
                      {skills}
                    </Text>
                  ) : null}
                </View>
                <View style={{ alignItems: i18n.isRTL ? "flex-start" : "flex-end", justifyContent: "space-between", gap: t.spacing.sm }}>
                  {s.desiredSalary ? (
                    <View style={{ alignItems: i18n.isRTL ? "flex-start" : "flex-end" }}>
                      <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, fontFamily: t.font.family.uiMedium }}>
                        {`${s.desiredSalary.toLocaleString("en-US")} ${s.desiredSalaryCurrency ?? ""}`.trim()}
                      </Text>
                      <Text style={{ color: t.color.subtle, fontSize: t.font.size.micro }}>Desired</Text>
                    </View>
                  ) : (
                    <View />
                  )}
                  {invited ? (
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: t.color.successTint }}>
                      <Icon name="check" size={t.icon.sm} color={t.color.successDeep} />
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={selectedJobTitle ? i18n.t("Invite to {job}", { job: selectedJobTitle }) : i18n.t("Invite to apply")}
                      disabled={!!pendingAction}
                      onPress={() => invite(s)}
                      hitSlop={8}
                      style={({ pressed }) => ({
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: t.color.primary,
                        opacity: pendingAction ? 0.5 : pressed ? 0.8 : 1,
                      })}
                    >
                      {inviting ? <ActivityIndicator size="small" color={t.color.onPrimary} /> : <Icon name="send" size={t.icon.sm} color={t.color.onPrimary} />}
                    </Pressable>
                  )}
                </View>
              </Pressable>
              {cvProblem?.seekerId === s.id ? (
                <View style={{ marginTop: t.spacing.sm }}>
                  <FormNotice tone="warning" title={i18n.t("Couldn't open the CV")} message={cvProblem.message} />
                </View>
              ) : null}
            </View>
          );
        }}
      />
      {menuFor ? (
        <Sheet
          visible
          onClose={() => setMenuFor(null)}
          title={menuFor.name}
          actions={[
            unlocks.isUnlocked(menuFor.id)
              ? { label: "View profile", icon: "person", onPress: () => openProfile(menuFor) }
              : { label: "Unlock profile", icon: "lock", onPress: () => openProfile(menuFor) },
            ...(menuFor.hasCv ? [{ label: "View CV", icon: "doc", onPress: () => openCv(menuFor) } as SheetAction] : []),
            {
              label: "Save to folder",
              icon: "folder",
              onPress: () => (folders.folders.length ? setFolderCandidate(menuFor) : Alert.alert(i18n.t("No folders yet"), i18n.t("Create a CV folder first."))),
            },
            ...(selectedJob && !invitedKey.has(`${selectedJob}:${menuFor.id}`)
              ? [{ label: selectedJobTitle ? i18n.t("Invite to {job}", { job: selectedJobTitle }) : "Invite to apply", icon: "send", onPress: () => invite(menuFor) } as SheetAction]
              : []),
          ]}
        />
      ) : null}
      <SearchSelectModal
        visible={!!folderCandidate}
        onClose={() => setFolderCandidate(null)}
        title="Add to CV folder"
        options={folders.folders.map((f) => ({ value: f.id, label: `${f.name} · ${f.count}` }))}
        onSelect={(folderId) => { void addToFolder(folderId); }}
        searchPlaceholder="Search folders"
      />
    </SafeAreaView>
  );
}
