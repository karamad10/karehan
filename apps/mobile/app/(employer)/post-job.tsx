import { useEffect, useState } from "react";
import { View, Switch } from "react-native";
import { useForm, Controller, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  postJobSchema, type PostJobInput, EMPLOYMENT_TYPES, LOCATION_MODES, canFeature,
  EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS, EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS,
  GENDERS, GENDER_LABELS, COUNTRIES,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, Chip, DateField, PillPicker, KeyboardFormScrollView, CityCountryField, SearchSelectField } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { quotaErrorMessage } from "../../src/lib/functionError";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useSubscription } from "../../src/billing/useSubscription";
import { fetchCategories } from "../../src/jobs/categories";
import { searchPredefined } from "../../src/profile/skills";
import { supabase } from "../../src/lib/supabase";
import { useI18n } from "../../src/i18n/useI18n";
import { JobDescriptionAssist } from "../../src/employer/JobDescriptionAssist";
import { useGenderPreferenceEnabled } from "../../src/lib/useAppSettings";

const CURRENCIES = ["SAR", "AED", "USD"] as const;
const TODAY = new Date();
const CURRENT_YEAR = TODAY.getFullYear();

const EMPTY: PostJobInput = { title: "", title_ar: "", category: "", employment_type: "full_time", location_mode: "on_site", location_text: "", apply_url: "", salary_min: null, salary_max: null, salary_currency: "SAR", salary_period: "", experience_min: null, experience_max: null, experience_level: null, education_level_required: null, gender_preference: null, nationality_requirement: "", designation: "", description: "", description_ar: "", application_deadline: "" } as PostJobInput;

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
  const [categories, setCategories] = useState<string[]>([]);
  const [skills, setSkills] = useState<{ id: string; name: string }[]>([]);
  const [skillTerm, setSkillTerm] = useState(""); const [skillResults, setSkillResults] = useState<{ id: string; name: string }[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { control, handleSubmit, reset, setValue, formState } = useForm<PostJobInput>({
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

  useEffect(() => { fetchCategories().then(setCategories); }, []);
  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data: job } = await supabase.from("jobs").select("*").eq("id", id).single();
      if (job) reset(job as PostJobInput);
      if (job) setIsFeatured(!!job.is_featured);
      const { data: js } = await supabase.from("job_skills").select("skill_id, skills(name)").eq("job_id", id);
      setSkills((js ?? []).map((r: any) => ({ id: r.skill_id, name: r.skills?.name })));
    })();
  }, [id, reset]);

  const onSkillSearch = async (x: string) => { setSkillTerm(x); setSkillResults(x.length >= 2 ? await searchPredefined(x) : []); };
  const addJobSkill = (s: { id: string; name: string }) => { if (!skills.some((k) => k.id === s.id)) setSkills([...skills, s]); setSkillTerm(""); setSkillResults([]); };
  const removeJobSkill = (sid: string) => setSkills(skills.filter((k) => k.id !== sid));

  const onSubmit = handleSubmit(async (v) => {
    setSubmitError(null);
    try {
      const skillIds = skills.map((s) => s.id);
      if (id) await updateJob(id, v, skillIds, isFeatured && featuredAllowed);
      else await createJob(v, skillIds, isFeatured && featuredAllowed);
      router.back();
    } catch (e: any) {
      // A job posting spends a job credit (charged by a trigger), so "you have
      // no postings left this year" arrives as a raw constraint message.
      const quota = quotaErrorMessage(e);
      setSubmitError(
        quota
          ?? (e?.message
            ? `${i18n.t("Couldn't save the job.")} ${e.message}`
            : i18n.t("Couldn't save the job. Please try again.")),
      );
    }
  });

  return (
    <KeyboardFormScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}>
      <Display style={{ fontSize: t.font.size.display }}>{id ? "Edit job" : "Post a job"}</Display>
      <Controller control={control} name="title" render={({ field, fieldState }) => (<Input label="Job title" value={field.value} onChangeText={field.onChange} maxLength={120} placeholder={i18n.t("e.g. Senior Accountant")} error={fieldState.error?.message} />)} />
      <Controller control={control} name="title_ar" render={({ field, fieldState }) => (<Input label="Job title (Arabic, optional)" value={field.value ?? ""} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
      <SearchSelectField label="Category" value={category || undefined} options={categories.map((value) => ({ value, label: value }))} onChange={(value) => value && setValue("category", value, { shouldValidate: formState.isSubmitted })} searchPlaceholder="Search categories" />
      <SearchSelectField label="Employment type" value={employmentType} options={EMPLOYMENT_TYPES.map((value) => ({ value, label: i18n.t(value.replaceAll("_", " ")) }))} onChange={(value) => value && setValue("employment_type", value as PostJobInput["employment_type"])} />
      <SearchSelectField label="Location" value={locationMode} options={LOCATION_MODES.map((value) => ({ value, label: i18n.t(value.replaceAll("_", " ")) }))} onChange={(value) => value && setValue("location_mode", value as PostJobInput["location_mode"])} />
      <Controller control={control} name="location_text" render={({ field }) => (<CityCountryField cityLabel="City (optional)" countryLabel="Country" value={field.value ?? ""} onChange={field.onChange} />)} />
      <Controller control={control} name="apply_url" render={({ field, fieldState }) => (<Input label="External apply URL (optional)" value={field.value ?? ""} onChangeText={field.onChange} autoCapitalize="none" keyboardType="default" maxLength={500} placeholder="https://company.com/careers/123" error={fieldState.error?.message} />)} />
      <SearchSelectField label="Salary currency" value={currency ?? "SAR"} options={CURRENCIES.map((value) => ({ value, label: value }))} onChange={(value) => value && setValue("salary_currency", value)} />
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Controller control={control} name="salary_min" render={({ field, fieldState }) => (<Input label="Salary min (optional)" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(parseSalary(x))} keyboardType="number-pad" maxLength={9} placeholder="5000" error={fieldState.error?.message} />)} />
        </View>
        <View style={{ flex: 1 }}>
          <Controller control={control} name="salary_max" render={({ field, fieldState }) => (<Input label="Salary max (optional)" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(parseSalary(x))} keyboardType="number-pad" maxLength={9} placeholder="9000" error={fieldState.error?.message} />)} />
        </View>
      </View>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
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
      <Controller control={control} name="nationality_requirement" render={({ field }) => (<SearchSelectField label="Nationality requirement (optional)" value={field.value || undefined} options={COUNTRIES.map((c) => ({ value: c.en, label: `${c.flag} ${c.en}` }))} onChange={(v) => field.onChange(v ?? "")} searchPlaceholder="Search country" />)} />
      <Controller control={control} name="designation" render={({ field, fieldState }) => (<Input label="Designation (optional)" value={field.value ?? ""} onChangeText={field.onChange} maxLength={120} placeholder={i18n.t("e.g. Senior Accountant")} error={fieldState.error?.message} />)} />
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
      <Controller control={control} name="description" render={({ field, fieldState }) => (<Input label="Description" value={field.value} onChangeText={field.onChange} multiline maxLength={5000} placeholder={i18n.t("Describe the role, responsibilities, and requirements")} error={fieldState.error?.message} />)} />
      <Controller control={control} name="description_ar" render={({ field, fieldState }) => (<Input label="Description (Arabic, optional)" value={field.value ?? ""} onChangeText={field.onChange} multiline maxLength={5000} error={fieldState.error?.message} />)} />
      <Controller control={control} name="application_deadline" render={({ field, fieldState }) => (<DateField mode="date" label="Application deadline" value={field.value} onChange={field.onChange} minYear={CURRENT_YEAR} maxYear={CURRENT_YEAR + 5} minimumDate={TODAY} error={fieldState.error?.message} />)} />
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>Required skills</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{skills.map((s) => <Chip key={s.id} label={s.name} onRemove={() => removeJobSkill(s.id)} />)}</View>
      <Input label="Search skills" value={skillTerm} onChangeText={onSkillSearch} autoCapitalize="none" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{skillResults.map((r) => <Text key={r.id} onPress={() => addJobSkill(r)} style={{ color: t.color.primary, fontSize: t.font.size.meta }}>+ {r.name}</Text>)}</View>
      <View style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ fontSize: t.font.size.body, fontWeight: "700", color: featuredAllowed ? t.color.ink : t.color.muted }}>Feature this listing</Text>
          <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>Pin to the top + priority in search</Text>
        </View>
        <Switch
          value={isFeatured && featuredAllowed}
          disabled={!featuredAllowed}
          onValueChange={setIsFeatured}
          trackColor={{ true: t.color.primary }}
        />
      </View>
      {!featuredAllowed ? (
        <View style={{ backgroundColor: t.color.primaryTint, borderRadius: t.radius.md, padding: 11 }}>
          <Text style={{ fontSize: t.font.size.micro, color: t.color.primaryDeep }}>Featured listings are available on eligible organization plans.</Text>
        </View>
      ) : null}
      {submitError ? <Text raw style={{ color: t.color.danger, fontSize: t.font.size.body }}>{submitError}</Text> : null}
      {formState.isSubmitted && !formState.isValid ? <Text style={{ color: t.color.danger, fontSize: t.font.size.meta }}>Please fix the highlighted fields above.</Text> : null}
      <Button label={id ? "Save changes" : "Post job"} loading={formState.isSubmitting} onPress={onSubmit} />
    </KeyboardFormScrollView>
  );
}
