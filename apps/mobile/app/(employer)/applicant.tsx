import { useState } from "react";
import { Alert, ScrollView, View, Pressable, Linking } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Display, Text, Input, SectionCard, Chip, Avatar, SkeletonList, TimelineItem, StatusPill, Button, KeyboardFormScrollView } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useApplicant } from "../../src/applications/useApplicant";
import { useApplicantProfile } from "../../src/applications/useApplicantProfile";
import { useApplicantNote } from "../../src/applications/useApplicantNote";
import { useStartMessageThread } from "../../src/messages/useMessages";
import { APPLICATION_STATUSES, statusMeta, type ApplicationStatus } from "@talentsouq/shared";

export default function ApplicantScreen() {
  const t = useTheme();
  const router = useRouter();
  const { applicationId } = useLocalSearchParams<{ applicationId: string }>();
  const { data: appData, isLoading, setStatus } = useApplicant(applicationId);
  const seekerId = appData?.app?.seeker_id;
  const { data: prof } = useApplicantProfile(seekerId);
  const { start } = useStartMessageThread();
  const { note, save: saveNote, isSaving } = useApplicantNote(applicationId);
  // null = untouched (mirror the server value); a string = user is editing.
  const [draft, setDraft] = useState<string | null>(null);
  const noteValue = draft ?? note;
  const onSaveNote = async () => {
    try {
      await saveNote(noteValue);
      setDraft(null); // re-sync to the refetched server note
    } catch (e: any) {
      Alert.alert("Couldn't save note", e?.message ?? "Please try again.");
    }
  };
  if (isLoading || !appData?.app) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><SkeletonList count={3} /></ScrollView>;
  const app = appData.app;
  const current = app.status as ApplicationStatus;
  const name = prof?.base?.full_name ?? "Applicant";
  const openMessages = async () => {
    try {
      const threadId = await start(app.id);
      router.push({ pathname: "/(employer)/message-thread", params: { threadId } });
    } catch (e: any) {
      Alert.alert("Couldn't open messages", e?.message ?? "Please try again.");
    }
  };
  return (
    <KeyboardFormScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar uri={prof?.base?.avatar_url} monogram={(name[0] ?? "•").toUpperCase()} />
        <View style={{ flex: 1 }}>
          <Display raw style={{ fontSize: t.font.size.lg }}>{name}</Display>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{prof?.seeker?.headline ?? ""}</Text>
        </View>
        <StatusPill status={current} />
      </View>
      <Button label="Message applicant" icon="message" onPress={openMessages} />
      <SectionCard label="Set status">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {APPLICATION_STATUSES.map((s) => (
            <Pressable key={s} onPress={() => setStatus(s)}>
              <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: t.radius.pill, borderWidth: 1, borderColor: s === current ? t.color.primary : t.color.line, backgroundColor: s === current ? t.color.primaryTint : "transparent" }}>
                <Text style={{ fontSize: t.font.size.meta, color: s === current ? t.color.primaryDeep : t.color.muted }}>{statusMeta(s).label}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </SectionCard>
      <SectionCard label="Private note" icon="edit">
        <View style={{ gap: t.spacing.sm }}>
          <Input
            label="Only you can see this"
            value={noteValue}
            onChangeText={setDraft}
            multiline
            maxLength={5000}
            placeholder="Add a private note about this applicant…"
          />
          <Button label="Save note" variant="secondary" loading={isSaving} disabled={noteValue === note} onPress={onSaveNote} />
        </View>
      </SectionCard>
      {appData.cvUrl ? <Button label="Open CV" icon="doc" onPress={() => Linking.openURL(appData.cvUrl!)} /> : <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>No CV provided.</Text>}
      {appData.app.cover_letter ? <SectionCard label="Cover letter" icon="doc"><Text raw style={{ color: t.color.ink }}>{appData.app.cover_letter}</Text></SectionCard> : null}
      {prof?.seeker?.bio ? <SectionCard label="About" icon="person"><Text raw style={{ color: t.color.ink }}>{prof.seeker.bio}</Text></SectionCard> : null}
      {(prof?.experience ?? []).length ? <SectionCard label="Experience" icon="briefcase">{prof!.experience.map((e: any) => <TimelineItem key={e.id} title={e.title} meta={`${e.company} · ${e.start_date?.slice(0,4)}`} />)}</SectionCard> : null}
      {(prof?.education ?? []).length ? <SectionCard label="Education" icon="education">{prof!.education.map((e: any) => <TimelineItem key={e.id} title={e.degree || e.institution} meta={`${e.institution} · ${e.end_year ?? ""}`} />)}</SectionCard> : null}
      {(prof?.skills ?? []).length ? <SectionCard label="Skills" icon="skills"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{prof!.skills.map((s: any) => <Chip key={s.id} label={s.name} />)}</View></SectionCard> : null}
    </KeyboardFormScrollView>
  );
}
