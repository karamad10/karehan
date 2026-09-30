import { useState } from "react";
import { View, Alert } from "react-native";
import { useForm, Controller, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { educationSchema, type EducationInput } from "@talentsouq/shared";
import { Display, Input, Button, TimelineItem, DateField, RowActions, GradeField, KeyboardFormScrollView } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useI18n } from "../../src/i18n/useI18n";
import { errorText } from "../../src/lib/userError";

const EMPTY: EducationInput = { institution: "", degree: "", field_of_study: "", start_year: null, end_year: null, grade_system: "", grade: "", description: "" };

export default function EditEducation() {
  const t = useTheme();
  const i18n = useI18n();
  const { uid, data, invalidate } = useSeekerProfile();
  const [editingId, setEditingId] = useState<string | null>(null);
  const { control, handleSubmit, reset, setValue, formState } = useForm<EducationInput>({
    resolver: zodResolver(educationSchema) as Resolver<EducationInput>,
    defaultValues: EMPTY,
  });
  const gradeSystem = useWatch({ control, name: "grade_system" });
  const grade = useWatch({ control, name: "grade" });

  const startEdit = (e: any) => {
    setEditingId(e.id);
    reset({ institution: e.institution, degree: e.degree ?? "", field_of_study: e.field_of_study ?? "", start_year: e.start_year ?? null, end_year: e.end_year ?? null, grade_system: e.grade_system ?? "", grade: e.grade ?? "", description: e.description ?? "" });
  };
  const cancel = () => { setEditingId(null); reset(EMPTY); };

  const submit = handleSubmit(async (v) => {
    if (!uid) return;
    const payload = { institution: v.institution, degree: v.degree, field_of_study: v.field_of_study, start_year: v.start_year, end_year: v.end_year, grade_system: v.grade_system || null, grade: v.grade || null, description: v.description };
    const { error } = editingId
      ? await supabase.from("education").update(payload).eq("id", editingId)
      : await supabase.from("education").insert({ profile_id: uid, ...payload });
    if (error) { Alert.alert(i18n.t("Couldn't save"), errorText(error, i18n.t)); return; }
    cancel(); invalidate();
  });
  const remove = async (id: string) => {
    const { error } = await supabase.from("education").delete().eq("id", id);
    if (error) { Alert.alert(i18n.t("Couldn't delete"), errorText(error, i18n.t)); return; }
    if (editingId === id) cancel();
    invalidate();
  };

  return (
    <KeyboardFormScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm, paddingBottom: t.spacing.xl * 2 }}>
      <Display style={{ fontSize: 22 }}>Education</Display>
      {(data?.education ?? []).map((e: any) => (
        <View key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1 }}><TimelineItem title={e.degree || e.institution} meta={`${e.institution} · ${e.end_year ?? ""}`} /></View>
          <RowActions onEdit={() => startEdit(e)} onDelete={() => remove(e.id)} />
        </View>
      ))}
      <Display style={{ fontSize: 16, marginTop: 10 }}>{editingId ? "Edit entry" : "Add an entry"}</Display>
      <Controller control={control} name="institution" render={({ field, fieldState }) => (<Input label="Institution" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="degree" render={({ field }) => (<Input label="Degree" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="field_of_study" render={({ field }) => (<Input label="Field of study" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="end_year" render={({ field, fieldState }) => (<DateField mode="year" label="Graduation year" value={field.value ?? null} onChange={field.onChange} maxYear={new Date().getFullYear() + 10} optional error={fieldState.error?.message} />)} />
      <GradeField
        system={gradeSystem}
        grade={grade}
        onSystemChange={(s) => setValue("grade_system", s)}
        onGradeChange={(g) => setValue("grade", g, { shouldValidate: true })}
        error={formState.errors.grade?.message}
      />
      <Button label={editingId ? "Save changes" : "Add education"} loading={formState.isSubmitting} onPress={submit} />
      {editingId ? <Button label="Cancel" variant="secondary" onPress={cancel} /> : null}
    </KeyboardFormScrollView>
  );
}
