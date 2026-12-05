import { useState } from "react";
import { View, Alert } from "react-native";
import { useForm, Controller, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { formatJobTitle, experienceSchema, type ExperienceInput } from "@talentsouq/shared";
import { Input, Button, TimelineItem, DateField, Checkbox, RowActions, FormLayout, FormSection, SaveBar } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useI18n } from "../../src/i18n/useI18n";
import { errorText } from "../../src/lib/userError";

const EMPTY: ExperienceInput = { title: "", company: "", start_date: "", end_date: "", is_current: false, description: "" };

export default function EditExperience() {
  const t = useTheme();
  const i18n = useI18n();
  const { uid, data, invalidate } = useSeekerProfile();
  const [editingId, setEditingId] = useState<string | null>(null);
  const { control, handleSubmit, reset, setValue, formState } = useForm<ExperienceInput>({
    resolver: zodResolver(experienceSchema) as Resolver<ExperienceInput>,
    defaultValues: EMPTY,
  });
  const isCurrent = useWatch({ control, name: "is_current" });

  const startEdit = (e: any) => {
    setEditingId(e.id);
    reset({ title: e.title, company: e.company, start_date: e.start_date, end_date: e.end_date ?? "", is_current: e.is_current, description: e.description ?? "" });
  };
  const cancel = () => { setEditingId(null); reset(EMPTY); };

  const submit = () =>
    new Promise<boolean>((resolve) => {
      void handleSubmit(async (v) => {
    if (!uid) return resolve(false);
    const payload = { title: formatJobTitle(v.title), company: v.company, start_date: v.start_date, end_date: v.is_current ? null : (v.end_date || null), is_current: v.is_current, description: v.description };
    const { error } = editingId
      ? await supabase.from("work_experience").update(payload).eq("id", editingId)
      : await supabase.from("work_experience").insert({ profile_id: uid, ...payload });
    if (error) { Alert.alert(i18n.t("Couldn't save"), errorText(error, i18n.t)); return resolve(false); }
    cancel(); invalidate();
    resolve(true);
      }, () => resolve(false))();
    });
  const remove = async (id: string) => {
    const { error } = await supabase.from("work_experience").delete().eq("id", id);
    if (error) { Alert.alert(i18n.t("Couldn't delete"), errorText(error, i18n.t)); return; }
    if (editingId === id) cancel();
    invalidate();
  };

  return (
    <FormLayout
      title="Work experience"
      hint="Most recent first. Employers read the title, company and dates before anything else."
      footer={
        <View style={{ gap: t.spacing.sm }}>
          <SaveBar dirty={formState.isDirty} onSave={submit} label={editingId ? "Save changes" : "Add experience"} idleLabel={editingId ? "No changes yet" : "Fill in a job to add it"} />
          {editingId ? <Button label="Cancel" variant="ghost" onPress={cancel} /> : null}
        </View>
      }
    >
      {(data?.experience ?? []).length ? (
        <FormSection title="Your jobs">
          {(data?.experience ?? []).map((e: any) => (
            <View key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ flex: 1 }}><TimelineItem title={formatJobTitle(e.title)} meta={`${e.company} · ${e.start_date?.slice(0,4)}`} /></View>
              <RowActions onEdit={() => startEdit(e)} onDelete={() => remove(e.id)} />
            </View>
          ))}
        </FormSection>
      ) : null}
      <FormSection title={editingId ? "Edit job" : "Add a job"}>
        <Controller control={control} name="title" render={({ field, fieldState }) => (<Input label="Job title" value={field.value} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
        <Controller control={control} name="company" render={({ field, fieldState }) => (<Input label="Company" value={field.value} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
        {/* Month + year picker; the DB column is a date, so we store YYYY-MM-01. */}
        <Controller control={control} name="start_date" render={({ field, fieldState }) => (<DateField mode="month" label="Start date" value={field.value ? field.value.slice(0, 7) : ""} onChange={(ym) => field.onChange(ym ? `${ym}-01` : "")} error={fieldState.error?.message} />)} />
        <Controller control={control} name="is_current" render={({ field }) => (<Checkbox label="I currently work here" value={!!field.value} onValueChange={(v) => { field.onChange(v); if (v) setValue("end_date", ""); }} />)} />
        {!isCurrent ? (
          <Controller control={control} name="end_date" render={({ field, fieldState }) => (<DateField mode="month" label="End date" optional value={field.value ? field.value.slice(0, 7) : ""} onChange={(ym) => field.onChange(ym ? `${ym}-01` : "")} error={fieldState.error?.message} />)} />
        ) : null}
        <Controller control={control} name="description" render={({ field, fieldState }) => (<Input label="Description" value={field.value ?? ""} onChangeText={field.onChange} multiline maxLength={600} error={fieldState.error?.message} />)} />
      </FormSection>
    </FormLayout>
  );
}
