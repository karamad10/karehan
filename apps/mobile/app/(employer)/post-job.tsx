import { useEffect, useMemo, useState } from "react";
import { View, Switch } from "react-native";
import { useForm, Controller, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useLocalSearchParams } from "expo-router";
import { JOB_COLUMNS,
  postJobSchema, type PostJobInput, EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS, LOCATION_MODES, LOCATION_MODE_LABELS, canFeature,
  EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS, EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS,
  GENDERS, GENDER_LABELS,
} from "@talentsouq/shared";
import {
  Display, Text, Input, Button, Chip, DateField, PillPicker, KeyboardFormScrollView,
  CityCountryField, SearchSelectField, StepProgress, FormNotice, Card,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { quotaError } from "../../src/lib/functionError";
import { errorText } from "../../src/lib/userError";
import { countryNameOptions } from "../../src/lib/countryOptions";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useSubscription } from "../../src/billing/useSubscription";
import { fetchCategories } from "../../src/jobs/categories";
import { searchPredefined } from "../../src/profile/skills";
import { supabase } from "../../src/lib/supabase";
import { useI18n } from "../../src/i18n/useI18n";
import { JobDescriptionAssist } from "../../src/employer/JobDescriptionAssist";
import { useGenderPreferenceEnabled } from "../../src/lib/useAppSettings";
import { useClientCompanies } from "../../src/employer/useClientCompanies";

const CURRENCIES = ["SAR", "AED", "USD"] as const;
const TODAY = new Date();
const CURRENT_YEAR = TODAY.getFullYear();

const EMPTY: PostJobInput = { title: "", title_ar: "", category: "", employment_type: "full_time", location_mode: "on_site", location_text: "", apply_url: "", salary_min: null, salary_max: null, salary_currency: "SAR", salary_period: "", experience_min: null, experience_max: null, experience_level: null, education_level_required: null, gender_preference: null, nationality_requirement: "", designation: "", description: "", description_ar: "", application_deadline: "" } as PostJobInput;

/**
 * The form in steps.
 *
 * It was one 24-field column: the employer scrolled past Arabic job title,
 * nationality requirement and gender preference to reach the description, and
 * the only signal that anything was wrong arrived at the very bottom, after
 * submitting, as "Please fix the highlighted fields above" — above being
 * anywhere in two screens of scroll.
 *
 * Long mobile forms do better broken into short, themed steps with a visible
 * position, validated as you leave each one: the user sees how much is left,
 * every error surfaces beside the field that caused it and within a screen of
 * where they are, and each screen asks one kind of question instead of twelve
 * unrelated ones. The steps are ordered the way the decision is actually made —
 * what the job is, where it is and what it pays, who you want, how you describe
 * it, and when it closes.
 *
 * `fields` is what gets validated before the step advances. Steps whose fields
 * are all optional still validate, so a malformed apply URL cannot slip past.
 */
const STEPS: { key: string; label: string; fields: (keyof PostJobInput)[] }[] = [
  { key: "basics", label: "The role", fields: ["title", "title_ar", "category", "employment_type"] },
  { key: "place", label: "Place and pay", fields: ["location_mode", "location_text", "apply_url", "salary_currency", "salary_min", "salary_max"] },
  { key: "who", label: "Who you want", fields: ["experience_min", "experience_max", "experience_level", "education_level_required", "gender_preference", "nationality_requirement", "designation"] },
  { key: "describe", label: "Description", fields: ["description", "description_ar"] },
  { key: "publish", label: "Publish", fields: ["application_deadline"] },
];

// Years of experience: digits only, capped at two digits (0–60 enforced by schema).
const parseYears = (x: string): number | null => {
  const digits = x.replace(/\D/g, "").slice(0, 2);
  return digits ? parseInt(digits, 10) : null;
};

// "32313123" → 32313123, "" → null; digits only, capped so it always fits a Postgres int.
const parseSalary = (x: string): number | null => {
  const digits = x.replace(/\D/g, "").slice(0, 9);
  return digits ? parseInt(digits, 10) : null;
};

export default function PostJob() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { createJob, updateJob } = useEmployerJobs();
  const { plan } = useSubscription();
  const featuredAllowed = canFeature(plan);
  const genderPreferenceEnabled = useGenderPreferenceEnabled();
  const [isFeatured, setIsFeatured] = useState(false);
  // Agencies: who the job is for. "" is the organisation itself.
  const clients = useClientCompanies().data ?? [];
  const [clientId, setClientId] = useState("");
  const [confidential, setConfidential] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [skills, setSkills] = useState<{ id: string; name: string }[]>([]);
  const [skillTerm, setSkillTerm] = useState(""); const [skillResults, setSkillResults] = useState<{ id: string; name: string }[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  // The furthest step reached, so the progress bar can jump back freely but not
  // skip ahead over fields that have never been validated.
  //
  // Editing an existing job starts with every step reachable: it is already
  // filled in, and an employer fixing one typo in the salary should not have to
  // walk through five steps to get at it.
  const [reached, setReached] = useState(() => (id ? STEPS.length - 1 : 0));
  const { control, handleSubmit, reset, setValue, trigger, formState } = useForm<PostJobInput>({
    resolver: zodResolver(postJobSchema) as Resolver<PostJobInput>, defaultValues: EMPTY,
  });
  const titleValue = useWatch({ control, name: "title" });
  const category = useWatch({ control, name: "category" });
  const employmentType = useWatch({ control, name: "employment_type" });
  const locationMode = useWatch({ control, name: "location_mode" });
  const currency = useWatch({ control, name: "salary_currency" });
  const experienceLevel = useWatch({ control, name: "experience_level" });
  const educationRequired = useWatch({ control, name: "education_level_required" });
  const genderPreference = useWatch({ control, name: "gender_preference" });
  const nationalityRequirement = useWatch({ control, name: "nationality_requirement" });
  // B5 (Q6): gender or nationality may only be set when the law allows it; say so where it is set.
  const setsProtectedCriterion = (!!genderPreference && genderPreference !== "prefer_not_to_say") || !!nationalityRequirement;
  const description = useWatch({ control, name: "description" });
  const deadline = useWatch({ control, name: "application_deadline" });

  useEffect(() => { fetchCategories().then(setCategories); }, []);
  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: job } = await supabase.from("jobs").select(JOB_COLUMNS).eq("id", id).single();
      if (job) reset(job as PostJobInput);
      if (job) setIsFeatured(!!job.is_featured);
      if (job) setClientId(job.client_company_id ?? "");
      if (job) setConfidential(!!job.is_confidential);
      const { data: js } = await supabase.from("job_skills").select("skill_id, skills(name)").eq("job_id", id);
      setSkills((js ?? []).map((r: any) => ({ id: r.skill_id, name: r.skills?.name })));
    })();
  }, [id, reset]);

  const onSkillSearch = async (x: string) => { setSkillTerm(x); setSkillResults(x.length >= 2 ? await searchPredefined(x) : []); };
  const addJobSkill = (s: { id: string; name: string }) => { if (!skills.some((k) => k.id === s.id)) setSkills([...skills, s]); setSkillTerm(""); setSkillResults([]); };
  const removeJobSkill = (sid: string) => setSkills(skills.filter((k) => k.id !== sid));

  const goTo = (next: number) => { setStep(next); setReached((r) => Math.max(r, next)); };

  const next = async () => {
    setSubmitError(null);
    const ok = await trigger(STEPS[step].fields as never);
    if (!ok) return;
    goTo(Math.min(step + 1, STEPS.length - 1));
  };

  const onSubmit = handleSubmit(async (v) => {
    setSubmitError(null);
    try {
      const skillIds = skills.map((s) => s.id);
      const client = { clientCompanyId: clientId || null, isConfidential: !!clientId && confidential };
      if (id) await updateJob(id, v, skillIds, isFeatured && featuredAllowed, client);
      else await createJob(v, skillIds, isFeatured && featuredAllowed, client);
      router.back();
    } catch (e: any) {
      // A job posting spends a job credit (charged by a trigger), so "you have
      // no postings left this year" arrives as a raw constraint message.
      const quota = quotaError(e);
      setSubmitError(
        quota
          ? errorText(quota, i18n.t)
          : e?.message
            ? `${i18n.t("Couldn't save the job.")}\n${errorText(e, i18n.t)}`
            : i18n.t("Couldn't save the job. Please try again."),
      );
    }
  }, () => {
    // A field on an earlier step failed. Land the employer on it rather than
    // printing "fix the fields above" on a screen that has no failing field.
    const firstBad = STEPS.findIndex((s) => s.fields.some((f) => formState.errors[f]));
    if (firstBad >= 0) setStep(firstBad);
  });

  // Filled in enough to count as done, for the progress bar's ticks. This is
  // "has content", not "is valid" — validity is enforced on the way out of the
  // step and again on submit. A step the user has not reached yet is never
  // done: steps 2 and 3 start with defaults, and ticking them on a fresh form
  // made the bar look as if it filled out of order.
  const done = useMemo(() => [
    !!titleValue?.trim() && !!category,
    !!locationMode,
    true,
    !!description?.trim(),
    !!deadline,
  ].map((d, i) => d && i <= reached), [titleValue, category, locationMode, description, deadline, reached]);

  const last = step === STEPS.length - 1;
  const row = i18n.isRTL ? "row-reverse" : "row";

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xxl }}
    >
      <Display style={{ fontSize: t.font.size.display }}>{id ? "Edit job" : "Post a job"}</Display>

      <StepProgress
        steps={STEPS}
        index={step}
        done={done}
        onJump={goTo}
        canJump={(i) => i <= reached}
      />

      {step === 0 ? (
        <>
          {clients.length || clientId ? (
            <>
              <SearchSelectField
                label="Posting for"
                value={clientId || "self"}
                options={[{ value: "self", label: i18n.t("Our company") }, ...clients.map((c) => ({ value: c.id, label: c.name }))]}
                onChange={(value) => {
                  const next = value && value !== "self" ? value : "";
                  setClientId(next);
                  if (!next) setConfidential(false);
                }}
              />
              {clientId ? (
                <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between", gap: t.spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: t.font.size.body, color: t.color.ink }}>Keep the client confidential</Text>
                    <Text style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: t.color.muted }}>
                      {'Candidates see "Client of" your company, with your logo'}
                    </Text>
                  </View>
                  <Switch value={confidential} onValueChange={setConfidential} trackColor={{ true: t.color.primary }} />
                </View>
              ) : null}
            </>
          ) : null}
          <Controller control={control} name="title" render={({ field, fieldState }) => (<Input testID="job-title" label="Job title" value={field.value} onChangeText={field.onChange} maxLength={120} placeholder={i18n.t("e.g. Senior Accountant")} error={fieldState.error?.message} />)} />
          <SearchSelectField label="Category" value={category || undefined} options={categories.map((value) => ({ value, label: i18n.t(value) }))} onChange={(value) => value && setValue("category", value, { shouldValidate: formState.isSubmitted })} searchPlaceholder="Search categories" />
          <SearchSelectField label="Employment type" value={employmentType} options={EMPLOYMENT_TYPES.map((value) => ({ value, label: i18n.t(EMPLOYMENT_TYPE_LABELS[value]) }))} onChange={(value) => value && setValue("employment_type", value as PostJobInput["employment_type"])} />
          <Controller control={control} name="title_ar" render={({ field, fieldState }) => (<Input label="Job title (Arabic, optional)" value={field.value ?? ""} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
        </>
      ) : null}

      {step === 1 ? (
        <>
          <SearchSelectField label="Location" value={locationMode} options={LOCATION_MODES.map((value) => ({ value, label: i18n.t(LOCATION_MODE_LABELS[value]) }))} onChange={(value) => value && setValue("location_mode", value as PostJobInput["location_mode"])} />
          <Controller control={control} name="location_text" render={({ field }) => (<CityCountryField cityLabel="City (optional)" countryLabel="Country" value={field.value ?? ""} onChange={field.onChange} />)} />
          <SearchSelectField label="Salary currency" value={currency ?? "SAR"} options={CURRENCIES.map((value) => ({ value, label: value }))} onChange={(value) => value && setValue("salary_currency", value)} />
          <View style={{ flexDirection: row, gap: t.spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Controller control={control} name="salary_min" render={({ field, fieldState }) => (<Input label="Salary min (optional)" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(parseSalary(x))} keyboardType="number-pad" maxLength={9} placeholder="5000" error={fieldState.error?.message} />)} />
            </View>
            <View style={{ flex: 1 }}>
              <Controller control={control} name="salary_max" render={({ field, fieldState }) => (<Input label="Salary max (optional)" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(parseSalary(x))} keyboardType="number-pad" maxLength={9} placeholder="9000" error={fieldState.error?.message} />)} />
            </View>
          </View>
          <Controller control={control} name="apply_url" render={({ field, fieldState }) => (<Input label="External apply URL (optional)" value={field.value ?? ""} onChangeText={field.onChange} autoCapitalize="none" keyboardType="default" maxLength={500} placeholder="https://company.com/careers/123" error={fieldState.error?.message} />)} />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <View style={{ flexDirection: row, gap: t.spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Controller control={control} name="experience_min" render={({ field, fieldState }) => (<Input label="Experience min (years)" value={field.value != null ? String(field.value) : ""} onChangeText={(x) => field.onChange(parseYears(x))} keyboardType="number-pad" maxLength={2} placeholder="5" error={fieldState.error?.message} />)} />
            </View>
            <View style={{ flex: 1 }}>
              <Controller control={control} name="experience_max" render={({ field, fieldState }) => (<Input label="Experience max (years)" value={field.value != null ? String(field.value) : ""} onChangeText={(x) => field.onChange(parseYears(x))} keyboardType="number-pad" maxLength={2} placeholder="7" error={fieldState.error?.message} />)} />
            </View>
          </View>
          <PillPicker
            label={i18n.t("Experience level")}
            options={EXPERIENCE_LEVELS.map((v) => ({ value: v, label: i18n.t(EXPERIENCE_LEVEL_LABELS[v]) }))}
            selected={experienceLevel ?? undefined}
            onSelect={(v) => setValue("experience_level", (v ?? null) as PostJobInput["experience_level"])}
          />
          <PillPicker
            label={i18n.t("Education level required")}
            options={EDUCATION_LEVELS.map((v) => ({ value: v, label: i18n.t(EDUCATION_LEVEL_LABELS[v]) }))}
            selected={educationRequired ?? undefined}
            onSelect={(v) => setValue("education_level_required", (v ?? null) as PostJobInput["education_level_required"])}
          />
          {genderPreferenceEnabled ? (
            <PillPicker
              label={i18n.t("Gender preference")}
              options={GENDERS.map((v) => ({ value: v, label: i18n.t(GENDER_LABELS[v]) }))}
              selected={genderPreference ?? undefined}
              onSelect={(v) => setValue("gender_preference", (v ?? null) as PostJobInput["gender_preference"])}
            />
          ) : null}

          <View style={{ gap: t.spacing.sm }}>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>Required skills</Text>
            {skills.length ? (
              <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.sm }}>
                {skills.map((s) => <Chip key={s.id} label={s.name} onRemove={() => removeJobSkill(s.id)} />)}
              </View>
            ) : null}
            <Input label="Search skills" value={skillTerm} onChangeText={onSkillSearch} autoCapitalize="none" placeholder={i18n.t("e.g. AutoCAD")} />
            {/* Results were bare "+ Name" text at 13pt with no box — a row of
                targets about 18pt tall. They are chips now, like every other
                add-this control in the app. */}
            {skillResults.length ? (
              <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.sm }}>
                {skillResults.map((r) => <Chip key={r.id} icon="add" label={r.name} onPress={() => addJobSkill(r)} />)}
              </View>
            ) : null}
          </View>

          <Controller control={control} name="nationality_requirement" render={({ field }) => (<SearchSelectField label="Nationality requirement (optional)" value={field.value || undefined} options={countryNameOptions(i18n.language)} onChange={(v) => field.onChange(v ?? "")} searchPlaceholder="Search country" />)} />
          {setsProtectedCriterion ? (
            <FormNotice
              tone="info"
              title={i18n.t("Check this is a genuine requirement")}
              message={i18n.t("UAE law only allows a gender or nationality requirement in specific cases, for example Emiratisation roles. Candidates who don't match it can still apply.")}
            />
          ) : null}
          <Controller control={control} name="designation" render={({ field, fieldState }) => (<Input label="Designation (optional)" value={field.value ?? ""} onChangeText={field.onChange} maxLength={120} placeholder={i18n.t("e.g. Senior Accountant")} error={fieldState.error?.message} />)} />
        </>
      ) : null}

      {step === 3 ? (
        <>
          <JobDescriptionAssist
            title={titleValue ?? ""}
            employmentType={employmentType}
            location={locationMode}
            seniority={experienceLevel}
            onDraft={(draft) => {
              // Only fill the title when the employer left it to us.
              if (!titleValue?.trim()) setValue("title", draft.title, { shouldValidate: true });
              setValue("description", draft.description, { shouldValidate: true });
            }}
          />
          <Controller control={control} name="description" render={({ field, fieldState }) => (<Input testID="job-description" label="Description" value={field.value} onChangeText={field.onChange} multiline maxLength={5000} placeholder={i18n.t("Describe the role, responsibilities, and requirements")} error={fieldState.error?.message} />)} />
          <Controller control={control} name="description_ar" render={({ field, fieldState }) => (<Input label="Description (Arabic, optional)" value={field.value ?? ""} onChangeText={field.onChange} multiline maxLength={5000} error={fieldState.error?.message} />)} />
        </>
      ) : null}

      {step === 4 ? (
        <>
          <Controller control={control} name="application_deadline" render={({ field, fieldState }) => (<DateField mode="date" label="Application deadline" value={field.value} onChange={field.onChange} minYear={CURRENT_YEAR} maxYear={CURRENT_YEAR + 5} minimumDate={TODAY} error={fieldState.error?.message} />)} />

          <View style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, flexDirection: row, alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1, paddingRight: t.spacing.ms }}>
              <Text style={{ fontSize: t.font.size.body, fontFamily: t.font.family.uiBold, color: featuredAllowed ? t.color.ink : t.color.muted }}>Feature this listing</Text>
              <Text style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: t.color.muted }}>Pin to the top + priority in search</Text>
            </View>
            <Switch
              value={isFeatured && featuredAllowed}
              disabled={!featuredAllowed}
              onValueChange={setIsFeatured}
              trackColor={{ true: t.color.primary }}
            />
          </View>
          {!featuredAllowed ? (
            <FormNotice tone="info" title={i18n.t("Not on your plan")} message={i18n.t("Featured listings are available on eligible organization plans.")} />
          ) : null}

          {/* A last look at the decisions made three screens ago, so nothing is
              published on the strength of remembering it correctly. */}
          <Card inset>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>Summary</Text>
            {[
              [i18n.t("Job title"), titleValue || "—"],
              [i18n.t("Category"), category || "—"],
              [i18n.t("Employment type"), i18n.t(String(employmentType).replaceAll("_", " "))],
              [i18n.t("Location"), i18n.t(String(locationMode).replaceAll("_", " "))],
              [i18n.t("Required skills"), skills.length ? skills.map((s) => s.name).join(", ") : "—"],
            ].map(([k, v]) => (
              <View key={k} style={{ flexDirection: row, gap: t.spacing.sm, alignItems: "flex-start" }}>
                <Text raw style={{ width: 110, color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>{k}</Text>
                <Text raw numberOfLines={2} style={{ flex: 1, color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>{v}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {submitError ? <FormNotice tone="warning" title={i18n.t("Couldn't save the job")} message={submitError} /> : null}

      <View style={{ flexDirection: row, gap: t.spacing.sm }}>
        {step > 0 ? (
          <View style={{ flex: 1 }}>
            <Button label="Back" variant="secondary" onPress={() => setStep(step - 1)} />
          </View>
        ) : null}
        <View style={{ flex: step > 0 ? 1.4 : 1 }}>
          {last ? (
            <Button label={id ? "Save changes" : "Post job"} loading={formState.isSubmitting} onPress={onSubmit} />
          ) : (
            <Button label="Continue" onPress={next} />
          )}
        </View>
      </View>
    </KeyboardFormScrollView>
  );
}
