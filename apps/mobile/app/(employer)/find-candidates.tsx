import { useMemo, useState } from "react";
import { Alert, FlatList, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Avatar, Button, Chip, EmptyState, ErrorState, Input, PageTitle, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { supabase } from "../../src/lib/supabase";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useSeekerDirectory, filterSeekers, rankSeekers, type DirectorySeeker } from "../../src/invites/useSeekerDirectory";
import { useInvites } from "../../src/invites/useInvites";

export default function FindCandidates() {
  const t = useTheme();
  const i18n = useI18n();
  const [term, setTerm] = useState("");
  const [jobId, setJobId] = useState<string | undefined>();
  const directory = useSeekerDirectory();
  const { data: jobs } = useEmployerJobs();
  const { sent, sendInvite } = useInvites();

  const activeJobs = (jobs ?? []).filter((j: any) => j.status === "active");
  const selectedJob = jobId ?? activeJobs[0]?.id;
  const selectedJobLocation = activeJobs.find((j: any) => j.id === selectedJob)?.location_text ?? null;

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

  // Computed inline; the React Compiler memoizes. (Manual useMemo here can't be
  // preserved because selectedJobLocation is derived per-render.)
  const results = rankSeekers(filterSeekers(directory.data ?? [], term), jobSkills.data ?? [], selectedJobLocation);
  const invitedKey = useMemo(
    () => new Set((sent.data ?? []).map((i: any) => `${i.job_id}:${i.seeker_id}`)),
    [sent.data],
  );

  const invite = async (seeker: DirectorySeeker) => {
    if (!selectedJob) {
      Alert.alert(i18n.t("Pick a job first"), i18n.t("Post or select an active job to invite candidates to."));
      return;
    }
    const { error } = await sendInvite(selectedJob, seeker.id, "");
    if (error === "already-invited") Alert.alert(i18n.t("Already invited"), i18n.t("You've already invited this candidate to that job."));
    else if (error) Alert.alert(i18n.t("Couldn't send invite"), error);
    else Alert.alert(i18n.t("Invite sent"), i18n.t("We've notified the candidate."));
  };

  const header = (
    <View style={{ gap: t.spacing.sm, marginBottom: t.spacing.sm }}>
      <PageTitle title="Find candidates" eyebrow="Talent" />
      <Input label="Search by name, title, skill, or location" value={term} onChangeText={setTerm} autoCapitalize="none" />
      <Text style={{ fontSize: t.font.size.micro, color: t.color.muted, fontFamily: t.font.family.uiBold, letterSpacing: 0.8 }}>
        {i18n.t("INVITE TO").toUpperCase()}
      </Text>
      {activeJobs.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: t.spacing.xs }}>
          {activeJobs.map((j: any) => (
            <Chip key={j.id} label={j.title} selected={selectedJob === j.id} onPress={() => setJobId(j.id)} />
          ))}
        </View>
      ) : (
        <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{i18n.t("Post an active job to start inviting candidates.")}</Text>
      )}
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <FlatList
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}
        data={results}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          directory.isLoading ? <SkeletonList count={4} />
            : directory.isError ? <ErrorState onRetry={directory.refetch} />
            : <EmptyState icon="people" title="No candidates found" body="Try a different name, skill, or location." />
        }
        renderItem={({ item: s }) => {
          const invited = selectedJob ? invitedKey.has(`${selectedJob}:${s.id}`) : false;
          return (
            <View style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 10 }}>
              <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
                <Avatar uri={s.avatarUrl} monogram={(s.name[0] ?? "C").toUpperCase()} size={44} />
                <View style={{ flex: 1 }}>
                  <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }}>{s.name}</Text>
                  {s.headline ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }} numberOfLines={1}>{s.headline}</Text> : null}
                  {s.location ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }} numberOfLines={1}>{s.location}</Text> : null}
                </View>
                {s.match > 0 ? (
                  <View style={{ alignItems: i18n.isRTL ? "flex-start" : "flex-end", gap: 3 }}>
                    <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{i18n.t("Match")}</Text>
                    <View style={{ flexDirection: "row", gap: 3 }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <View key={n} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: n <= s.match ? t.color.accent : t.color.line }} />
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
              {s.skills.length ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {s.skills.slice(0, 6).map((sk) => <Chip key={sk} label={sk} />)}
                </View>
              ) : null}
              <Button
                label={invited ? "Invited" : "Invite to apply"}
                icon="send"
                size="sm"
                variant={invited ? "secondary" : "primary"}
                onPress={() => !invited && invite(s)}
              />
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}
