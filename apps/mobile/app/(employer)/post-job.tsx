import { useEffect, useState } from "react";
import { ScrollView, View, Pressable, Switch } from "react-native";
import { useForm, Controller, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useLocalSearchParams } from "expo-router";
import { postJobSchema, type PostJobInput, EMPLOYMENT_TYPES, LOCATION_MODES, canFeature } from "@karehan/shared";
import { Display, Text, Input, Button, Chip } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useSubscription } from "../../src/billing/useSubscription";
import { fetchCategories } from "../../src/jobs/categories";
import { searchPredefined } from "../../src/profile/skills";
import { supabase } from "../../src/lib/supabase";

const EMPTY: PostJobInput = { title: "", category: "", employment_type: "full_time", location_mode: "on_site", location_text: "", salary_min: null, salary_max: null, salary_currency: "", salary_period: "", description: "", application_deadline: "" } as PostJobInput;

type PickerProps = {
  label: string;
  value: string;
  options: readonly string[];
  onPick: (o: string) => void;
  theme: ReturnType<typeof useTheme>;
};

function Picker({ label, value, options, onPick, theme: t }: PickerProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {options.map((o) => (
          <Pressable key={o} onPress={() => onPick(o)}>
            <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: t.radius.pill, borderWidth: 1, borderColor: value === o ? t.color.indigo : t.color.line, backgroundColor: value === o ? t.color.indigoTint : "transparent" }}>
              <Text style={{ fontSize: t.font.size.meta, color: value === o ? t.color.indigoDeep : t.color.muted }}>{o.replace("_", " ")}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function PostJob() {
  const t = useTheme(); const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { createJob, updateJob } = useEmployerJobs();
  const { plan } = useSubscription();
  const featuredAllowed = canFeature(plan);
  const [isFeatured, setIsFeatured] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [skills, setSkills] = useState<{ id: string; name: string }[]>([]);
  const [skillTerm, setSkillTerm] = useState(""); const [skillResults, setSkillResults] = useState<{ id: string; name: string }[]>([]);
  const { control, handleSubmit, reset, setValue, formState } = useForm<PostJobInput>({
    resolver: zodResolver(postJobSchema) as Resolver<PostJobInput>, defaultValues: EMPTY,
  });
  const category = useWatch({ control, name: "category" });
  const employmentType = useWatch({ control, name: "employment_type" });
  const locationMode = useWatch({ control, name: "location_mode" });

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
    const skillIds = skills.map((s) => s.id);
    if (id) await updateJob(id, v, skillIds, isFeatured && featuredAllowed);
    else await createJob(v, skillIds, isFeatured && featuredAllowed);
    router.back();
  });

  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}>
      <Display style={{ fontSize: t.font.size.display }}>{id ? "Edit job" : "Post a job"}</Display>
      <Controller control={control} name="title" render={({ field, fieldState }) => (<Input label="Job title" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Picker theme={t} label="Category" value={category ?? ""} options={categories} onPick={(o) => setValue("category", o)} />
      <Picker theme={t} label="Employment type" value={employmentType} options={EMPLOYMENT_TYPES} onPick={(o) => setValue("employment_type", o as PostJobInput["employment_type"])} />
      <Picker theme={t} label="Location" value={locationMode} options={LOCATION_MODES} onPick={(o) => setValue("location_mode", o as PostJobInput["location_mode"])} />
      <Controller control={control} name="location_text" render={({ field }) => (<Input label="Location (city/country)" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="salary_min" render={({ field }) => (<Input label="Salary min (optional)" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(x ? parseInt(x, 10) : null)} />)} />
      <Controller control={control} name="salary_max" render={({ field, fieldState }) => (<Input label="Salary max (optional)" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(x ? parseInt(x, 10) : null)} error={fieldState.error?.message} />)} />
      <Controller control={control} name="description" render={({ field, fieldState }) => (<Input label="Description" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="application_deadline" render={({ field, fieldState }) => (<Input label="Application deadline (YYYY-MM-DD)" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>Required skills</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{skills.map((s) => <Chip key={s.id} label={s.name} accent="indigo" onRemove={() => removeJobSkill(s.id)} />)}</View>
      <Input label="Search skills" value={skillTerm} onChangeText={onSkillSearch} autoCapitalize="none" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{skillResults.map((r) => <Text key={r.id} onPress={() => addJobSkill(r)} style={{ color: t.color.indigo, fontSize: t.font.size.meta }}>+ {r.name}</Text>)}</View>
      <View style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ fontSize: t.font.size.body, fontWeight: "700", color: featuredAllowed ? t.color.ink : t.color.muted }}>Feature this listing</Text>
          <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>Pin to the top + priority in search</Text>
        </View>
        <Switch
          value={isFeatured && featuredAllowed}
          disabled={!featuredAllowed}
          onValueChange={setIsFeatured}
          trackColor={{ true: t.color.indigo }}
        />
      </View>
      {!featuredAllowed ? (
        <Pressable onPress={() => router.push("/(employer)/billing")} style={{ backgroundColor: t.color.indigoTint, borderRadius: t.radius.md, padding: 11 }}>
          <Text style={{ fontSize: t.font.size.micro, color: t.color.indigoDeep }}>🔒 Featured listings are a Pro feature. Upgrade to promote your jobs.</Text>
        </Pressable>
      ) : null}
      <Button label={id ? "Save changes" : "Post job"} accent="employer" loading={formState.isSubmitting} onPress={onSubmit} />
    </ScrollView>
  );
}
