import { useEffect, useState } from "react";
import { View, Pressable, Switch } from "react-native";
import { useForm, Controller, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  postJobSchema, type PostJobInput, EMPLOYMENT_TYPES, LOCATION_MODES, canFeature,
  EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS, EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS,
  GENDERS, GENDER_LABELS,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, Chip, PillPicker, KeyboardFormScrollView } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useSubscription } from "../../src/billing/useSubscription";
import { fetchCategories } from "../../src/jobs/categories";
import { searchPredefined } from "../../src/profile/skills";
import { supabase } from "../../src/lib/supabase";
import { useI18n } from "../../src/i18n/useI18n";
import { formatDateInput } from "../../src/lib/dateInput";
import { JobDescriptionAssist } from "../../src/employer/JobDescriptionAssist";
import { useGenderPreferenceEnabled } from "../../src/lib/useAppSettings";

const CURRENCIES = ["SAR", "AED", "USD"] as const;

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

type PickerProps = {
  label: string;
  value: string;
  options: readonly string[];
  onPick: (o: string) => void;
  theme: ReturnType<typeof useTheme>;
  error?: string;
};

function Picker({ label, value, options, onPick, theme: t, error }: PickerProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {options.map((o) => (
          <Pressable key={o} onPress={() => onPick(o)}>
            <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: t.radius.pill, borderWidth: 1, borderColor: value === o ? t.color.primary : error ? t.color.danger : t.color.line, backgroundColor: value === o ? t.color.primaryTint : "transparent" }}>
              <Text style={{ fontSize: t.font.size.meta, color: value === o ? t.color.primaryDeep : t.color.muted }}>{o.replace("_", " ")}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      {error ? <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>{error}</Text> : null}
    </View>
  );
}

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
      setSubmitError(e?.message ? `${i18n.t("Couldn't save the job.")} ${e.message}` : i18n.t("Couldn't save the job. Please try again."));
    }
  });

  return (
    <KeyboardFormScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}>
      <Display style={{ fontSize: t.font.size.display }}>{id ? "Edit job" : "Post a job"}</Display>
      <Controller control={control} name="title" render={({ field, fieldState }) => (<Input label="Job title" value={field.value} onChangeText={field.onChange} maxLength={120} placeholder={i18n.t("e.g. Senior Accountant")} error={fieldState.error?.message} />)} />
      <Controller control={control} name="title_ar" render={({ field, fieldState }) => (<Input label="Job title (Arabic, optional)" value={field.value ?? ""} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
      <Picker theme={t} label={i18n.t("Category")} value={category ?? ""} options={categories} onPick={(o) => setValue("category", o, { shouldValidate: formState.isSubmitted })} error={formState.errors.category?.message} />
      <Picker theme={t} label={i18n.t("Employment type")} value={employmentType} options={EMPLOYMENT_TYPES} onPick={(o) => setValue("employment_type", o as PostJobInput["employment_type"])} />
      <Picker theme={t} label={i18n.t("Location")} value={locationMode} options={LOCATION_MODES} onPick={(o) => setValue("location_mode", o as PostJobInput["location_mode"])} />
      <Controller control={control} name="location_text" render={({ field, fieldState }) => (<Input label="Location (city/country)" value={field.value ?? ""} onChangeText={field.onChange} maxLength={120} placeholder={i18n.t("e.g. Riyadh, Saudi Arabia")} error={fieldState.error?.message} />)} />
      <Controller control={control} name="apply_url" render={({ field, fieldState }) => (<Input label="External apply URL (optional)" value={field.value ?? ""} onChangeText={field.onChange} autoCapitalize="none" keyboardType="default" maxLength={500} placeholder="https://company.com/careers/123" error={fieldState.error?.message} />)} />
      <Picker theme={t} label={i18n.t("Salary currency")} value={currency ?? "SAR"} options={CURRENCIES} onPick={(o) => setValue("salary_currency", o)} />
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
      <Controller control={control} name="nationality_requirement" render={({ field, fieldState }) => (<Input label="Nationality requirement (optional)" value={field.value ?? ""} onChangeText={field.onChange} maxLength={120} placeholder={i18n.t("e.g. Any GCC national")} error={fieldState.error?.message} />)} />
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
      <Controller control={control} name="application_deadline" render={({ field, fieldState }) => (<Input label="Application deadline (YYYY-MM-DD)" value={field.value} onChangeText={(x) => field.onChange(formatDateInput(x))} keyboardType="number-pad" maxLength={10} placeholder="2026-12-31" error={fieldState.error?.message} />)} />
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
