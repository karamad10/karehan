import { ScrollView, View } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { educationSchema, type EducationInput } from "@karehan/shared";
import { Display, Text, Input, Button, TimelineItem } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";

export default function EditEducation() {
  const t = useTheme();
  const { uid, data, invalidate } = useSeekerProfile();
  const { control, handleSubmit, reset, formState } = useForm<EducationInput>({
    resolver: zodResolver(educationSchema),
    defaultValues: { institution: "", degree: "", field_of_study: "", start_year: null, end_year: null, description: "" },
  });
  const add = handleSubmit(async (v) => {
    if (!uid) return;
    await supabase.from("education").insert({ profile_id: uid, institution: v.institution, degree: v.degree, field_of_study: v.field_of_study, start_year: v.start_year, end_year: v.end_year, description: v.description });
    reset(); invalidate();
  });
  const remove = async (id: string) => { await supabase.from("education").delete().eq("id", id); invalidate(); };

  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: 22 }}>Education</Display>
      {(data?.education ?? []).map((e: any) => (
        <View key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <TimelineItem title={e.degree || e.institution} meta={`${e.institution} · ${e.end_year ?? ""}`} />
          <Text onPress={() => remove(e.id)} style={{ color: t.color.danger, fontSize: 12 }}>Delete</Text>
        </View>
      ))}
      <Display style={{ fontSize: 16, marginTop: 10 }}>Add an entry</Display>
      <Controller control={control} name="institution" render={({ field, fieldState }) => (<Input label="Institution" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="degree" render={({ field }) => (<Input label="Degree" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="field_of_study" render={({ field }) => (<Input label="Field of study" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="end_year" render={({ field }) => (<Input label="Graduation year" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(x ? parseInt(x, 10) : null)} />)} />
      <Button label="Add education" loading={formState.isSubmitting} onPress={add} />
    </ScrollView>
  );
}
