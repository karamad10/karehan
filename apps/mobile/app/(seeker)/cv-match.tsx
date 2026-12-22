import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import {
  EDUCATION_LEVEL_LABELS,
  NOTICE_PERIOD_LABELS,
  VISA_STATUS_LABELS,
} from "@talentsouq/shared";
import {
  Button,
  Checkbox,
  Chip,
  CvUploadField,
  EmptyState,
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
import { supabase } from "../../src/lib/supabase";
import { useCvMatchEnabled } from "../../src/lib/useAppSettings";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useCvUpload } from "../../src/profile/useCvUpload";
import { addSkill } from "../../src/profile/skills";
import { errorText } from "../../src/lib/userError";
import type { Database } from "@talentsouq/shared";
import {
  cvMatchExtract,
  cvMatchRank,
  MatchError,
  type CvMatchResponse,
  type CvProfile,
  type Seniority,
} from "../../src/match/api";
import { ReasonLine, ScoreBadge, SkillFit } from "../../src/match/MatchParts";

const SENIORITY: { value: Seniority; label: string }[] = [
  { value: "entry", label: "Junior" },
  { value: "mid", label: "Mid" },
  { value: "senior", label: "Senior" },
  { value: "executive", label: "Lead" },
];

/** Below this, the list is the closest jobs, not matches, and says so. */
const CLOSE_MATCH = 40;

/** What each refusal means to the seeker, in words they can act on. */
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
        body: "Please upload your CV as a PDF or a Word (.docx) file.",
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
    case "disabled":
      return {
        title: "CV Match is switched off",
        body: "Please try again later.",
      };
    default:
      return { title: "Something went wrong", body: "Please try again." };
  }
}

export default function CvMatchScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const enabled = useCvMatchEnabled();
  const { uid, data, isLoading, invalidate } = useSeekerProfile();
  const cv = useCvUpload();
  const hasCv = cv.hasCv;
  const consented = !!data?.seeker?.ai_cv_consent_at;

  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<CvMatchResponse | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CvProfile | null>(null);
  const [skillsText, setSkillsText] = useState("");
  const [salaryText, setSalaryText] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const extract = useMutation({
    mutationFn: () => cvMatchExtract(!consented && consent),
    onSuccess: (r) => {
      setResult(r);
      setEditing(false);
      invalidate(); // consent and the CV may have just been saved
    },
  });
  const rank = useMutation({
    mutationFn: (profile: CvProfile) => cvMatchRank(profile),
    // A re-rank keeps what the CV said (for "Save to profile") and whether it was the fallback.
    onSuccess: (r) => {
      setResult((prev) => ({
        ...r,
        fallback: prev?.fallback ?? null,
        fromCv: prev?.fromCv ?? null,
      }));
      setEditing(false);
    },
  });

  // A fresh upload from this screen goes straight on to the match.
  useEffect(() => {
    if (cv.status === "success" && (consented || consent) && !extract.isPending)
      extract.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cv.status]);

  const startEdit = () => {
    if (!result) return;
    setDraft(result.profile);
    setSkillsText(result.profile.skills.join(", "));
    setSalaryText(
      result.profile.expectedSalary
        ? String(result.profile.expectedSalary)
        : "",
    );
    setEditing(true);
  };
  const applyEdit = () => {
    if (!draft) return;
    const salary = Number(salaryText.replace(/[^\d.]/g, ""));
    rank.mutate({
      ...draft,
      skills: skillsText
        .split(/[,،\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
      expectedSalary: Number.isFinite(salary) && salary > 0 ? salary : null,
    });
  };

  if (isLoading)
    return (
      <Screen>
        <SkeletonList count={3} />
      </Screen>
    );
  if (!enabled) {
    return (
      <Screen>
        <EmptyState
          icon="ai"
          title="CV Match isn't available yet"
          body="We'll let you know when it's ready."
        />
      </Screen>
    );
  }

  const failure = extract.error ?? rank.error;
  const failureCopy = failure
    ? errorCopy(failure instanceof MatchError ? failure.code : "server_error")
    : null;
  const busy = extract.isPending || rank.isPending;
  const canRun = hasCv && (consented || consent) && cv.status !== "uploading";

  // ── Before the first match: the CV and the consent ──────────────────────
  if (!result) {
    return (
      <Screen scroll>
        <PageTitle title="Match my CV" eyebrow="TalentAI" />
        <Text
          style={{
            color: t.color.muted,
            fontSize: t.font.size.body,
            lineHeight: t.font.line.body,
          }}
        >
          We read your CV and show you the jobs on TalentSouq that fit it, best
          first, with the reason for each.
        </Text>
        <SectionCard label="Your CV" icon="doc">
          <CvUploadField cv={cv} />
          <Text
            style={{
              color: t.color.muted,
              fontSize: t.font.size.micro,
              lineHeight: t.font.line.micro,
            }}
          >
            A CV you upload here becomes the CV on your profile.
          </Text>
        </SectionCard>
        {!consented ? (
          <Checkbox
            label="I agree that TalentSouq's AI reads my CV to find matching jobs. Employers don't see what it reads."
            value={consent}
            onValueChange={setConsent}
          />
        ) : null}
        {failureCopy ? (
          <FormNotice
            tone="warning"
            title={failureCopy.title}
            message={failureCopy.body}
          />
        ) : null}
        {busy ? (
          <SectionCard label="Reading your CV" icon="ai">
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
              This takes about 10 seconds.
            </Text>
            <SkeletonList count={2} />
          </SectionCard>
        ) : (
          <Button
            label="Find my matches"
            icon="ai"
            disabled={!canRun}
            onPress={() => extract.mutate()}
          />
        )}
      </Screen>
    );
  }

  // ── Results ─────────────────────────────────────────────────────────────
  const p = result.profile;
  const top = result.results[0]?.score ?? 0;
  const seniorityLabel = SENIORITY.find((s) => s.value === p.seniority)?.label;

  return (
    <Screen scroll>
      <PageTitle title="Jobs that match your CV" eyebrow="TalentAI" />
      {result.fallback ? (
        <FormNotice
          tone="info"
          title="We couldn't read your CV just now"
          message="These matches use the details on your profile instead."
        />
      ) : null}

      <SectionCard
        label="What we read"
        icon="ai"
        action={editing ? undefined : "Edit"}
        onAction={editing ? undefined : startEdit}
      >
        {editing && draft ? (
          <View style={{ gap: t.spacing.sm }}>
            <Input
              label="Role"
              value={draft.headline ?? ""}
              onChangeText={(v) => setDraft({ ...draft, headline: v })}
            />
            <Text
              style={{
                color: t.color.muted,
                fontSize: t.font.size.meta,
                fontFamily: t.font.family.uiBold,
              }}
            >
              Seniority
            </Text>
            <View
              style={{
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                flexWrap: "wrap",
                gap: t.spacing.xs,
              }}
            >
              {SENIORITY.map((s) => (
                <Chip
                  key={s.value}
                  label={i18n.t(s.label)}
                  selected={draft.seniority === s.value}
                  onPress={() => setDraft({ ...draft, seniority: s.value })}
                />
              ))}
            </View>
            <Input
              label="City"
              value={draft.city ?? ""}
              onChangeText={(v) => setDraft({ ...draft, city: v })}
            />
            <Input
              label="Expected monthly salary"
              value={salaryText}
              onChangeText={setSalaryText}
              keyboardType="number-pad"
            />
            <Input
              label="Skills, separated by commas"
              value={skillsText}
              onChangeText={setSkillsText}
              multiline
            />
            <Button
              label="Update matches"
              icon="search"
              loading={rank.isPending}
              onPress={applyEdit}
            />
            <Button
              label="Cancel"
              variant="ghost"
              onPress={() => setEditing(false)}
            />
          </View>
        ) : (
          <View style={{ gap: t.spacing.sm }}>
            <View
              style={{
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                flexWrap: "wrap",
                gap: t.spacing.xs,
              }}
            >
              {p.headline ? <Chip label={p.headline} icon="briefcase" /> : null}
              {seniorityLabel ? <Chip label={i18n.t(seniorityLabel)} /> : null}
              {p.city ? <Chip label={p.city} icon="location" /> : null}
              {p.expectedSalary ? (
                <Chip
                  label={`${p.expectedSalary.toLocaleString()} ${p.expectedSalaryCurrency ?? ""}`.trim()}
                  icon="salary"
                />
              ) : null}
              {p.totalExperienceYears !== null ? (
                <Chip
                  label={i18n.t("{years} yrs experience", {
                    years: p.totalExperienceYears,
                  })}
                />
              ) : null}
            </View>
            {p.skills.length ? (
              <Text
                raw
                style={{
                  color: t.color.muted,
                  fontSize: t.font.size.micro,
                  lineHeight: t.font.line.micro,
                }}
              >
                {`${i18n.t("Skills")}: ${p.skills.slice(0, 12).join(", ")}${p.skills.length > 12 ? "…" : ""}`}
              </Text>
            ) : null}
          </View>
        )}
      </SectionCard>

      {failureCopy ? (
        <FormNotice
          tone="warning"
          title={failureCopy.title}
          message={failureCopy.body}
        />
      ) : null}

      {result.results.length === 0 ? (
        (result.hiddenUnrelated ?? 0) > 0 ? (
          <EmptyState
            icon="briefcase"
            title="No jobs in your field right now"
            body={i18n.t(
              "We only show jobs that fit your experience, and none of the {count} live jobs do yet. Turn on weekly matches and we'll tell you when one is posted.",
              { count: result.totalJobs },
            )}
            action={
              <Button
                label="Turn on weekly matches"
                icon="bell"
                variant="secondary"
                onPress={() => router.push("/(seeker)/matches")}
              />
            }
          />
        ) : (
          <EmptyState
            icon="briefcase"
            title="No live jobs right now"
            body="Check back soon: new jobs are posted every week."
          />
        )
      ) : (
        <>
          <Text
            style={{
              color: t.color.muted,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
            }}
          >
            {top < CLOSE_MATCH
              ? i18n.t(
                  "No close matches yet. These are the closest jobs to your CV.",
                )
              : i18n.t("{count} jobs, best match first", {
                  count: result.results.length,
                })}
          </Text>
          {result.results.map((r) => (
            <Pressable
              key={r.job.id}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/(seeker)/job-detail",
                  params: { id: r.job.id },
                })
              }
              style={({ pressed }) => ({
                backgroundColor: t.color.surface,
                borderColor: t.color.line,
                borderWidth: 1,
                borderRadius: t.radius.lg,
                padding: t.spacing.md,
                gap: 10,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View
                style={{
                  flexDirection: i18n.isRTL ? "row-reverse" : "row",
                  gap: 12,
                  alignItems: "flex-start",
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    raw
                    style={{
                      fontSize: t.font.size.title,
                      lineHeight: t.font.line.title,
                      fontFamily: t.font.family.uiBold,
                    }}
                  >
                    {i18n.language === "ar" && r.job.titleAr
                      ? r.job.titleAr
                      : r.job.title}
                  </Text>
                  <Text
                    raw
                    style={{ color: t.color.muted, fontSize: t.font.size.meta }}
                    numberOfLines={1}
                  >
                    {[r.job.company, r.job.locationText]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                  {r.job.salaryMin || r.job.salaryMax ? (
                    <Text
                      raw
                      style={{
                        color: t.color.muted,
                        fontSize: t.font.size.micro,
                      }}
                    >
                      {`${[r.job.salaryMin, r.job.salaryMax]
                        .filter(Boolean)
                        .map((n) => n!.toLocaleString())
                        .join("–")} ${r.job.salaryCurrency ?? ""}`.trim()}
                    </Text>
                  ) : null}
                </View>
                <ScoreBadge score={r.score} />
              </View>
              <ReasonLine parts={r.reasonParts} />
              <SkillFit matched={r.matchedSkills} missing={r.missingSkills} />
              {r.applied ? (
                <Text
                  style={{
                    color: t.color.successDeep,
                    fontSize: t.font.size.micro,
                    fontFamily: t.font.family.uiBold,
                  }}
                >
                  Applied
                </Text>
              ) : null}
            </Pressable>
          ))}
        </>
      )}

      {uid && !result.fallback && result.fromCv ? (
        reviewing ? (
          <SaveToProfile
            uid={uid}
            read={result.fromCv}
            current={data}
            onSaved={invalidate}
            onDone={() => setReviewing(false)}
          />
        ) : (
          <Button
            label="Save these details to my profile"
            icon="person"
            variant="secondary"
            onPress={() => setReviewing(true)}
          />
        )
      ) : null}
      <Button
        label="Match again"
        variant="ghost"
        loading={extract.isPending}
        onPress={() => extract.mutate()}
      />
    </Screen>
  );
}

type Field = { key: string; label: string; value: string };

/**
 * The first half of R7: what the CV said, offered field by field, written only
 * for the boxes the seeker leaves ticked. Only fields that differ from the
 * profile are offered, and skills are added, never replaced.
 */
function SaveToProfile({
  uid,
  read,
  current,
  onSaved,
  onDone,
}: {
  uid: string;
  read: CvProfile;
  current: ReturnType<typeof useSeekerProfile>["data"];
  onSaved: () => void;
  onDone: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const seeker = (current?.seeker ?? {}) as Record<string, unknown>;
  const haveSkills = new Set(
    (current?.skills ?? []).map((s) => (s.name ?? "").toLowerCase()),
  );
  const newSkills = read.skills.filter((s) => !haveSkills.has(s.toLowerCase()));

  const fields = useMemo<Field[]>(() => {
    const f: Field[] = [];
    const offer = (
      key: string,
      label: string,
      value: unknown,
      shown: string | null | undefined,
      existing: unknown,
    ) => {
      if (value === null || value === undefined || value === "" || !shown)
        return;
      if (String(existing ?? "") === String(value)) return;
      f.push({ key, label, value: shown });
    };
    offer(
      "headline",
      "Headline",
      read.headline,
      read.headline,
      seeker.headline,
    );
    offer("location", "City", read.city, read.city, seeker.location);
    offer(
      "total_experience_years",
      "Years of experience",
      read.totalExperienceYears,
      read.totalExperienceYears !== null
        ? String(read.totalExperienceYears)
        : null,
      seeker.total_experience_years,
    );
    offer(
      "education_level",
      "Education",
      read.educationLevel,
      read.educationLevel
        ? i18n.t(EDUCATION_LEVEL_LABELS[read.educationLevel])
        : null,
      seeker.education_level,
    );
    offer(
      "field_of_study",
      "Field of study",
      read.fieldOfStudy,
      read.fieldOfStudy,
      seeker.field_of_study,
    );
    offer(
      "visa_status",
      "Visa",
      read.visaStatus,
      read.visaStatus ? i18n.t(VISA_STATUS_LABELS[read.visaStatus]) : null,
      seeker.visa_status,
    );
    offer(
      "notice_period",
      "Notice period",
      read.noticePeriod,
      read.noticePeriod
        ? i18n.t(NOTICE_PERIOD_LABELS[read.noticePeriod])
        : null,
      seeker.notice_period,
    );
    offer(
      "desired_salary",
      "Expected monthly salary",
      read.expectedSalary,
      read.expectedSalary
        ? `${read.expectedSalary.toLocaleString()} ${read.expectedSalaryCurrency ?? ""}`.trim()
        : null,
      seeker.desired_salary,
    );
    return f;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [read]);

  const [picked, setPicked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, true])),
  );
  const [addSkills, setAddSkills] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (!fields.length && !newSkills.length) {
    return (
      <FormNotice
        tone="success"
        title="Your profile already has these details"
        message="Nothing to add."
      />
    );
  }
  if (saved)
    return (
      <FormNotice
        tone="success"
        title="Saved to your profile"
        message="Your matches will use these details from now on."
      />
    );

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const values: Record<string, string | number | null> = {
        headline: read.headline,
        location: read.city,
        total_experience_years: read.totalExperienceYears,
        education_level: read.educationLevel,
        field_of_study: read.fieldOfStudy,
        visa_status: read.visaStatus,
        notice_period: read.noticePeriod,
        desired_salary: read.expectedSalary,
      };
      const update: Record<string, string | number | null> = {};
      for (const f of fields)
        if (picked[f.key]) update[f.key] = values[f.key] ?? null;
      // Keys come from the fixed list above, each a real column of job_seeker_profiles.
      const row =
        update as Database["public"]["Tables"]["job_seeker_profiles"]["Update"];
      if (update.desired_salary && read.expectedSalaryCurrency)
        update.desired_salary_currency = read.expectedSalaryCurrency;
      if (Object.keys(update).length) {
        const { error: e } = await supabase
          .from("job_seeker_profiles")
          .update(row)
          .eq("profile_id", uid);
        if (e) throw e;
      }
      if (addSkills) for (const s of newSkills.slice(0, 25)) await addSkill(s);
      onSaved();
      setSaved(true);
    } catch (e) {
      setError(errorText(e, i18n.t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard label="Save to your profile" icon="person">
      <Text
        style={{
          color: t.color.muted,
          fontSize: t.font.size.meta,
          lineHeight: t.font.line.meta,
        }}
      >
        {"Untick anything you don't want on your profile."}
      </Text>
      {fields.map((f) => (
        <Checkbox
          key={f.key}
          label={`${i18n.t(f.label)}: ${f.value}`}
          value={!!picked[f.key]}
          onValueChange={(v) => setPicked({ ...picked, [f.key]: v })}
        />
      ))}
      {newSkills.length ? (
        <Checkbox
          label={`${i18n.t("Add {count} skills", { count: Math.min(newSkills.length, 25) })}: ${newSkills.slice(0, 8).join(", ")}${newSkills.length > 8 ? "…" : ""}`}
          value={addSkills}
          onValueChange={setAddSkills}
        />
      ) : null}
      {error ? (
        <FormNotice tone="warning" title="Couldn't save" message={error} />
      ) : null}
      <Button
        label="Save to my profile"
        icon="check"
        loading={saving}
        onPress={save}
      />
      <Button label="Not now" variant="ghost" onPress={onDone} />
    </SectionCard>
  );
}
