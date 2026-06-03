import { ScrollView, View } from "react-native";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { experienceSchema, type ExperienceInput } from "@karehan/shared";
import { Display, Text, Input, Button, TimelineItem } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";

export default function EditExperience() {
  const t = useTheme();
  const { uid, data, invalidate } = useSeekerProfile();
  const { control, handleSubmit, reset, formState } = useForm<ExperienceInput>({
    resolver: zodResolver(experienceSchema) as Resolver<ExperienceInput>,
    defaultValues: { title: "", company: "", start_date: "", end_date: "", is_current: false, description: "" },
  });
  const add = handleSubmit(async (v) => {
    if (!uid) return;
    await supabase.from("work_experience").insert({ profile_id: uid, title: v.title, company: v.company, start_date: v.start_date, end_date: v.is_current ? null : (v.end_date || null), is_current: v.is_current, description: v.description });
    reset(); invalidate();
  });
  const remove = async (id: string) => { await supabase.from("work_experience").delete().eq("id", id); invalidate(); };

  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: 22 }}>Work experience</Display>
      {(data?.experience ?? []).map((e: any) => (
        <View key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <TimelineItem title={e.title} meta={`${e.company} · ${e.start_date?.slice(0,4)}`} />
          <Text onPress={() => remove(e.id)} style={{ color: t.color.danger, fontSize: 12 }}>Delete</Text>
        </View>
      ))}
      <Display style={{ fontSize: 16, marginTop: 10 }}>Add an entry</Display>
      <Controller control={control} name="title" render={({ field, fieldState }) => (<Input label="Job title" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="company" render={({ field, fieldState }) => (<Input label="Company" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="start_date" render={({ field, fieldState }) => (<Input label="Start date (YYYY-MM-DD)" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="end_date" render={({ field }) => (<Input label="End date (blank if current)" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="description" render={({ field }) => (<Input label="Description" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Button label="Add experience" loading={formState.isSubmitting} onPress={add} />
    </ScrollView>
  );
}
