import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { contactSchema, type ContactInput } from "@talentsouq/shared";
import { Alert } from "react-native";
import { FormLayout, FormSection, Input, PhoneInput, SaveBar } from "../../src/ui";
import { useI18n } from "../../src/i18n/useI18n";
import { errorText } from "../../src/lib/userError";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";

export default function CompanyContact() {
  const router = useRouter();
  const { t } = useI18n();
  const { uid, data, invalidate } = useEmployerProfile();
  const c: any = data ?? {};
  const { control, handleSubmit, formState } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema) as Resolver<ContactInput>,
    defaultValues: {
      contact_name: c.contact_name ?? "",
      contact_email: c.contact_email ?? "",
      contact_phone: c.contact_phone ?? "",
    },
    // `values`, not only `defaultValues`: on a cold start the profile is still
    // loading when this screen mounts, and a form filled once from `undefined`
    // stayed blank — then Save wrote those blanks over the real data.
    // `keepDirtyValues` keeps anything already typed when the data arrives.
    values: data
      ? {
        contact_name: c.contact_name ?? "",
        contact_email: c.contact_email ?? "",
        contact_phone: c.contact_phone ?? "",
        }
      : undefined,
    resetOptions: { keepDirtyValues: true },
  });

  const save = () =>
    new Promise<boolean>((resolve) => {
      void handleSubmit(
        async (v) => {
          if (!uid) return resolve(false);
          const { error } = await supabase
            .from("employer_profiles")
            .update({ contact_name: v.contact_name, contact_email: v.contact_email || null, contact_phone: v.contact_phone })
            .eq("profile_id", uid);
          if (error) { Alert.alert(t("Couldn't save"), errorText(error, t)); return resolve(false); }
          invalidate();
          resolve(true);
        },
        () => resolve(false),
      )();
    });

  return (
    <FormLayout
      title="Contact"
      hint="Who candidates and TalentSouq reach about your jobs. Shown to candidates you message."
      footer={<SaveBar dirty={formState.isDirty} onSave={save} onDone={() => router.back()} />}
    >
      <FormSection>
        <Controller
          control={control}
          name="contact_name"
          render={({ field, fieldState }) => (
            <Input label="Primary contact name" value={field.value ?? ""} onChangeText={field.onChange} autoCapitalize="words" autoComplete="name" error={fieldState.error?.message} />
          )}
        />
        <Controller
          control={control}
          name="contact_email"
          render={({ field, fieldState }) => (
            <Input label="Contact email" keyboardType="email-address" autoComplete="email" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />
          )}
        />
        <Controller
          control={control}
          name="contact_phone"
          render={({ field, fieldState }) => (
            <PhoneInput label="Contact phone" value={field.value ?? ""} onChange={field.onChange} error={fieldState.error?.message} />
          )}
        />
      </FormSection>
    </FormLayout>
  );
}
