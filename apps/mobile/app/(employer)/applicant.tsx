import { useState } from "react";
import { Alert, ScrollView, View, Linking } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Display, Text, Input, SectionCard, Chip, Avatar, SkeletonList, TimelineItem, StatusPill, Button, KeyboardFormScrollView, InfoRows } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { AboutBlock } from "../../src/profile/AboutBlock";
import { countryDisplayName } from "../../src/lib/countryOptions";
import { useI18n } from "../../src/i18n/useI18n";
import { errorText } from "../../src/lib/userError";
import { useApplicant } from "../../src/applications/useApplicant";
import { useApplicantProfile } from "../../src/applications/useApplicantProfile";
import { useApplicantNote } from "../../src/applications/useApplicantNote";
import { ASSIGNABLE_STATUSES, statusMeta, type ApplicationStatus, COUNTRY_BY_CODE, NOTICE_PERIOD_LABELS, VISA_STATUS_LABELS, formatCityCountry, formatJobTitle } from "@talentsouq/shared";
import { InterviewScheduler } from "../../src/employer/InterviewScheduler";
import { AiAssistCard, Bullets, Paragraph } from "../../src/employer/AiAssistCard";
import { useAiDrafts } from "../../src/employer/useAiDrafts";
import type {
  CandidateSummaryDraft, InterviewQuestionsDraft, OfferLetterDraft,
} from "../../src/employer/useRecruiterAi";
import { useRecruiterAi } from "../../src/employer/useRecruiterAi";
import { SendAssessmentCard } from "../../src/employer/SendAssessmentCard";

export default function ApplicantScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { applicationId } = useLocalSearchParams<{ applicationId: string }>();
  const { data: appData, isLoading, setStatus } = useApplicant(applicationId);
  const seekerId = appData?.app?.seeker_id;
  const { data: prof } = useApplicantProfile(seekerId);
  const { note, save: saveNote, isSaving } = useApplicantNote(applicationId);
  const ai = useRecruiterAi();
  // Drafts the organization already paid for. They outlive this screen now, so
  // coming back to a candidate does not mean buying the same brief twice.
  const drafts = useAiDrafts(applicationId);
  // null = untouched (mirror the server value); a string = user is editing.
  const [draft, setDraft] = useState<string | null>(null);
  const noteValue = draft ?? note;
  const onSaveNote = async () => {
    try {
      await saveNote(noteValue);
      setDraft(null); // re-sync to the refetched server note
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't save note"), errorText(e, i18n.t));
    }
  };
  if (isLoading || !appData?.app) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.screenPadding }}><SkeletonList count={3} /></ScrollView>;
  const app = appData.app;
  const current = app.status as ApplicationStatus;
  const name = prof?.base?.full_name ?? "Applicant";
  // The thread is created on the first send, not here — see `ThreadScreen`.
  const openMessages = () => {
    router.push({ pathname: "/(employer)/message-thread", params: { applicationId: app.id, title: name } });
  };
  return (
    <KeyboardFormScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}>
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
          {/* Was a hand-rolled pill that duplicated <Chip> exactly, but at
              ~31pt tall — under the tap minimum, on the one control that
              actually moves a candidate through the pipeline. */}
          {ASSIGNABLE_STATUSES.map((s) => (
            <Chip
              key={s}
              label={i18n.t(statusMeta(s).label)}
              selected={s === current}
              onPress={() => setStatus(s)}
            />
          ))}
        </View>
      </SectionCard>
      {/* AI Recruiter Assistant (spec Section 4) — each generator shows its
          credit cost before the employer confirms, and returns a draft. */}
      <AiAssistCard
        feature="candidate_summary"
        hint="A short brief on this candidate's fit for the role."
        saved={drafts.drafts.candidate_summary?.result as CandidateSummaryDraft | undefined}
        savedAt={drafts.drafts.candidate_summary?.createdAt}
        onGenerated={drafts.invalidate}
        run={() => ai.generateCandidateSummary(app.id)}
        copyText={(r) => [r.summary, "", "Strengths", ...r.strengths.map((x) => `• ${x}`), "", "Gaps", ...r.gaps.map((x) => `• ${x}`)].join("\n")}
        render={(r) => (
          <>
            <Paragraph>{r.summary}</Paragraph>
            <Bullets title="Strengths" items={r.strengths} tone="success" />
            <Bullets title="Gaps" items={r.gaps} tone="accent" />
          </>
        )}
      />
      <AiAssistCard
        feature="interview_questions"
        hint="Questions tailored to this candidate and this job."
        saved={drafts.drafts.interview_questions?.result as InterviewQuestionsDraft | undefined}
        savedAt={drafts.drafts.interview_questions?.createdAt}
        onGenerated={drafts.invalidate}
        run={() => ai.generateInterviewQuestions(app.id)}
        copyText={(r) => r.groups.flatMap((g) => [g.theme, ...g.questions.map((x) => `• ${x}`), ""]).join("\n").trim()}
        render={(r) => (
          <>
            {r.groups.map((g) => (
              <Bullets key={g.theme} title={g.theme} items={g.questions} />
            ))}
          </>
        )}
      />
      <AiAssistCard
        feature="offer_letter"
        hint="An offer letter draft. Terms you don't supply are left as placeholders."
        saved={drafts.drafts.offer_letter?.result as OfferLetterDraft | undefined}
        savedAt={drafts.drafts.offer_letter?.createdAt}
        onGenerated={drafts.invalidate}
        run={() => ai.generateOfferLetter({ applicationId: app.id })}
        copyText={(r) => `${r.subject}\n\n${r.body}`}
        render={(r) => (
          <>
            {/* The subject is a label, not the letter — it read as a stray
                first paragraph when both were rendered the same way. */}
            <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>
              {r.subject}
            </Text>
            <Paragraph>{r.body}</Paragraph>
          </>
        )}
      />
      <SendAssessmentCard applicationId={app.id} seekerId={app.seeker_id} />
      <InterviewScheduler applicationId={app.id} />
      <SectionCard label="Private note" icon="edit">
        <View style={{ gap: t.spacing.sm }}>
          <Input
            testID="applicant-note"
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
      {prof?.seeker?.bio ? <AboutBlock text={prof.seeker.bio} emptyText="" /> : null}
      {/* The facts an employer screens on, as label/value rows. */}
      {prof?.seeker ? (
        <SectionCard label="Candidate details" icon="person">
          <InfoRows
            rows={[
              { label: "Location", value: formatCityCountry(prof.seeker.location, prof.seeker.country_code ? COUNTRY_BY_CODE[prof.seeker.country_code]?.en : null) || null },
              { label: "Nationality", value: countryDisplayName(prof.seeker.nationality, i18n.language) },
              { label: "Visa", value: prof.seeker.visa_status ? i18n.t(VISA_STATUS_LABELS[prof.seeker.visa_status as keyof typeof VISA_STATUS_LABELS] ?? prof.seeker.visa_status) : null },
              { label: "Notice period", value: prof.seeker.notice_period ? i18n.t(NOTICE_PERIOD_LABELS[prof.seeker.notice_period as keyof typeof NOTICE_PERIOD_LABELS] ?? prof.seeker.notice_period) : null },
              { label: "Experience", value: prof.seeker.total_experience_years != null ? i18n.t("{years} yrs experience", { years: prof.seeker.total_experience_years }) : null },
              { label: "Expected salary", value: prof.seeker.desired_salary ? `${Number(prof.seeker.desired_salary).toLocaleString("en-US")} ${prof.seeker.desired_salary_currency ?? ""}`.trim() : null },
            ]}
          />
        </SectionCard>
      ) : null}
      {(prof?.experience ?? []).length ? <SectionCard label="Experience" icon="briefcase">{prof!.experience.map((e: any) => <TimelineItem key={e.id} title={formatJobTitle(e.title)} meta={`${e.company} · ${e.start_date?.slice(0,4)}`} />)}</SectionCard> : null}
      {(prof?.education ?? []).length ? <SectionCard label="Education" icon="education">{prof!.education.map((e: any) => <TimelineItem key={e.id} title={e.degree || e.institution} meta={`${e.institution} · ${e.end_year ?? ""}`} />)}</SectionCard> : null}
      {(prof?.skills ?? []).length ? <SectionCard label="Skills" icon="skills"><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{prof!.skills.map((s: any) => <Chip key={s.id} label={s.name} />)}</View></SectionCard> : null}
    </KeyboardFormScrollView>
  );
}
