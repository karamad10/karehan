import { useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import {
  Button,
  Card,
  Checkbox,
  Chip,
  CountrySelect,
  CvUploadField,
  DateField,
  FormNotice,
  Input,
  PageTitle,
  Screen,
  SectionCard,
  SkeletonList,
  Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useCvUpload } from "../../src/profile/useCvUpload";
import { cvImport, MatchError, type ImportDraft } from "../../src/match/api";
import { saveImportDraft } from "../../src/profile/saveImportDraft";
import { errorText } from "../../src/lib/userError";

/** What each refusal means, in words the seeker can act on. */
function errorCopy(code: string): { title: string; body: string } {
  switch (code) {
    case "no_cv":
      return {
        title: "Add your CV first",
        body: "Upload your CV above, then try again.",
      };
    case "file_refused":
      return {
        title: "We removed this file for safety",
        body: "It contained something we don't accept in CVs, such as macros, scripts or an embedded file. Please save your CV as a plain PDF or Word file and upload it again.",
      };
    case "unsupported_format":
      return {
        title: "We can't read this file",
        body: "Please upload your CV as a PDF or a Word (.docx) file. Older .doc files can be saved as .docx from Word.",
      };
    case "not_a_cv":
      return {
        title: "This doesn't look like a CV",
        body: "Please upload your CV and try again.",
      };
    case "rate_limited":
      return {
        title: "That's a lot of CV reads today",
        body: "You can read a CV 10 times a day. Try again tomorrow.",
      };
    case "ai_unavailable":
      return {
        title: "We couldn't read your CV just now",
        body: "Please try again in a minute, or fill in your profile by hand.",
      };
    default:
      return { title: "Something went wrong", body: "Please try again." };
  }
}

type Experience = ImportDraft["experience"][number];
type Education = ImportDraft["education"][number];

/**
 * Fill the profile from a CV: upload (or use the CV already there), let
 * TalentAI read it, then check and correct every field before saving.
 *
 * Before this, a CV was only a file: uploading one filled in nothing, and the
 * only reader (CV Match) took a headline and a skill list for ranking and left
 * the profile itself empty.
 */
export default function CvImportScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { uid, data, invalidate } = useSeekerProfile();
  const cv = useCvUpload();
  const consented = !!data?.seeker?.ai_cv_consent_at;
  const [consent, setConsent] = useState(false);
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const [replace, setReplace] = useState(false);
  const [skillText, setSkillText] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);

  const read = useMutation({
    mutationFn: () => cvImport(!consented && consent),
    onSuccess: (r) => {
      setDraft(r.draft);
      invalidate(); // consent may have just been recorded
    },
  });

  // A CV uploaded on this screen goes straight on to the read.
  useEffect(() => {
    if (cv.status === "success" && (consented || consent) && !read.isPending)
      read.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cv.status]);

  const save = useMutation({
    mutationFn: async () => {
      if (!uid || !draft || !data) return;
      await saveImportDraft(
        uid,
        draft,
        {
          experience: data.experience as {
            id: string;
            title: string;
            company: string;
          }[],
          education: data.education as {
            id: string;
            institution: string;
            degree: string | null;
          }[],
          skills: data.skills,
        },
        { replace },
      );
    },
    onSuccess: () => {
      invalidate();
      // Straight to the whole CV as it now reads, with Edit on every section.
      router.replace("/(seeker)/cv-preview");
    },
    onError: (e) => setSaveError(errorText(e, i18n.t)),
  });

  const failure = read.error
    ? errorCopy(
        read.error instanceof MatchError ? read.error.code : "server_error",
      )
    : null;
  const canRead =
    cv.hasCv && (consented || consent) && cv.status !== "uploading";
  const hasExisting =
    (data?.experience.length ?? 0) + (data?.education.length ?? 0) > 0;

  // ── Before the read: the CV and the consent ──────────────────────────────
  if (!draft) {
    return (
      <Screen scroll>
        <PageTitle title="Fill your profile from your CV" eyebrow="TalentAI" />
        <Text
          style={{
            color: t.color.muted,
            fontSize: t.font.size.body,
            lineHeight: t.font.line.body,
          }}
        >
          {
            "We read your name, contact details, summary, experience, education and skills. You check and correct everything before it's saved."
          }
        </Text>
        <SectionCard label="Your CV" icon="doc">
          <CvUploadField cv={cv} />
        </SectionCard>
        {!consented ? (
          <Checkbox
            label="I agree that TalentSouq's AI reads my CV to fill in my profile. Employers don't see what it reads."
            value={consent}
            onValueChange={setConsent}
          />
        ) : null}
        {failure ? (
          <FormNotice
            tone="warning"
            title={failure.title}
            message={failure.body}
          />
        ) : null}
        {read.isPending ? (
          <SectionCard label="Reading your CV" icon="ai">
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
              This takes about 20 seconds.
            </Text>
            <SkeletonList count={3} />
          </SectionCard>
        ) : (
          <Button
            label="Read my CV"
            icon="ai"
            disabled={!canRead}
            onPress={() => read.mutate()}
          />
        )}
        <Button
          label="Fill it in myself"
          variant="ghost"
          onPress={() => router.back()}
        />
      </Screen>
    );
  }

  // ── Review: every field editable ─────────────────────────────────────────
  const set = (patch: Partial<ImportDraft>) => setDraft({ ...draft, ...patch });
  const setJob = (i: number, patch: Partial<Experience>) =>
    set({
      experience: draft.experience.map((e, j) =>
        j === i ? { ...e, ...patch } : e,
      ),
    });
  const setSchool = (i: number, patch: Partial<Education>) =>
    set({
      education: draft.education.map((e, j) =>
        j === i ? { ...e, ...patch } : e,
      ),
    });
  const missingStart = draft.experience.some((e) => !e.startMonth);
  const addSkillFromText = () => {
    const next = skillText
      .split(/[,،\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!next.length) return;
    set({ skills: [...new Set([...draft.skills, ...next])].slice(0, 40) });
    setSkillText("");
  };

  return (
    <Screen scroll>
      <PageTitle title="Check what we read" eyebrow="TalentAI" />
      <Text
        style={{
          color: t.color.muted,
          fontSize: t.font.size.meta,
          lineHeight: t.font.line.meta,
        }}
      >
        {
          "Correct anything that's wrong or missing. Nothing is saved until you tap Save."
        }
      </Text>

      <SectionCard label="About you" icon="person">
        <Input
          label="Full name"
          value={draft.fullName ?? ""}
          onChangeText={(v) => set({ fullName: v })}
          autoCapitalize="words"
        />
        <Input
          label="Headline"
          value={draft.headline ?? ""}
          onChangeText={(v) => set({ headline: v })}
        />
        <Input
          label="Summary"
          value={draft.summary ?? ""}
          onChangeText={(v) => set({ summary: v })}
          multiline
          maxLength={600}
        />
      </SectionCard>

      <SectionCard label="Contact" icon="message">
        <Input
          label="Phone"
          value={draft.phone ?? ""}
          onChangeText={(v) => set({ phone: v })}
          keyboardType="number-pad"
        />
        <Input
          label="City"
          value={draft.city ?? ""}
          onChangeText={(v) => set({ city: v })}
          autoCapitalize="words"
        />
        <CountrySelect
          label="Country"
          value={draft.countryCode ?? ""}
          onChange={(v) => set({ countryCode: v || null })}
        />
        <Input
          label="LinkedIn"
          value={draft.linkedinUrl ?? ""}
          onChangeText={(v) => set({ linkedinUrl: v || null })}
          keyboardType="url"
          autoCapitalize="none"
        />
      </SectionCard>

      <SectionCard
        label="Experience"
        icon="briefcase"
        count={draft.experience.length}
      >
        {draft.experience.length === 0 ? (
          <Text style={{ color: t.color.muted }}>
            No jobs found on your CV. You can add them on your profile.
          </Text>
        ) : null}
        {draft.experience.map((e, i) => (
          <Card
            key={i}
            style={{ gap: t.spacing.sm, backgroundColor: t.color.surface2 }}
          >
            <Input
              label="Job title"
              value={e.title}
              onChangeText={(v) => setJob(i, { title: v })}
            />
            <Input
              label="Company"
              value={e.company}
              onChangeText={(v) => setJob(i, { company: v })}
            />
            <DateField
              mode="month"
              label="Start date"
              value={e.startMonth ?? ""}
              onChange={(ym) => setJob(i, { startMonth: ym || null })}
              error={!e.startMonth ? i18n.t("Add the start date") : undefined}
            />
            <Checkbox
              label="I currently work here"
              value={e.isCurrent}
              onValueChange={(v) =>
                setJob(i, { isCurrent: v, endMonth: v ? null : e.endMonth })
              }
            />
            {!e.isCurrent ? (
              <DateField
                mode="month"
                label="End date"
                optional
                value={e.endMonth ?? ""}
                onChange={(ym) => setJob(i, { endMonth: ym || null })}
              />
            ) : null}
            <Input
              label="What did you do there?"
              value={e.description}
              onChangeText={(v) => setJob(i, { description: v })}
              multiline
              maxLength={2000}
            />
            <Button
              label="Remove this job"
              icon="trash"
              variant="ghost"
              size="sm"
              onPress={() =>
                set({ experience: draft.experience.filter((_, j) => j !== i) })
              }
            />
          </Card>
        ))}
      </SectionCard>

      <SectionCard
        label="Education"
        icon="education"
        count={draft.education.length}
      >
        {draft.education.length === 0 ? (
          <Text style={{ color: t.color.muted }}>
            No education found on your CV.
          </Text>
        ) : null}
        {draft.education.map((e, i) => (
          <Card
            key={i}
            style={{ gap: t.spacing.sm, backgroundColor: t.color.surface2 }}
          >
            <Input
              label="Institution"
              value={e.institution}
              onChangeText={(v) => setSchool(i, { institution: v })}
            />
            <Input
              label="Degree"
              value={e.degree ?? ""}
              onChangeText={(v) => setSchool(i, { degree: v || null })}
            />
            <Input
              label="Field of study"
              value={e.fieldOfStudy ?? ""}
              onChangeText={(v) => setSchool(i, { fieldOfStudy: v || null })}
            />
            <DateField
              mode="year"
              label="Graduation year"
              optional
              value={e.endYear ?? null}
              maxYear={new Date().getFullYear() + 10}
              onChange={(y) => setSchool(i, { endYear: y ?? null })}
            />
            <Button
              label="Remove"
              icon="trash"
              variant="ghost"
              size="sm"
              onPress={() =>
                set({ education: draft.education.filter((_, j) => j !== i) })
              }
            />
          </Card>
        ))}
      </SectionCard>

      <SectionCard label="Skills" icon="skills" count={draft.skills.length}>
        <View
          style={{
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            flexWrap: "wrap",
            gap: t.spacing.xs,
          }}
        >
          {draft.skills.map((s) => (
            <Chip
              key={s}
              label={s}
              onRemove={() =>
                set({ skills: draft.skills.filter((x) => x !== s) })
              }
            />
          ))}
        </View>
        <Input
          label="Add skills, separated by commas"
          value={skillText}
          onChangeText={setSkillText}
          returnKeyType="done"
        />
        <Button
          label="Add"
          icon="add"
          variant="secondary"
          size="sm"
          onPress={addSkillFromText}
        />
      </SectionCard>

      {hasExisting ? (
        <Checkbox
          label="Replace the experience and education already on my profile"
          value={replace}
          onValueChange={setReplace}
        />
      ) : null}
      {missingStart ? (
        <FormNotice
          tone="warning"
          title="Some jobs have no start date"
          message="Add one, or remove the job. Jobs without a start date are not saved."
        />
      ) : null}
      {saveError ? (
        <FormNotice tone="warning" title="Couldn't save" message={saveError} />
      ) : null}
      <Button
        label="Save to my profile"
        icon="check"
        loading={save.isPending}
        onPress={() => {
          setSaveError(null);
          save.mutate();
        }}
      />
      <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
