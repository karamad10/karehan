import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { contactSchema, type ContactInput } from "@talentsouq/shared";
import { Screen, Display, Input, Button } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";

export default function CompanyContact() {
  const router = useRouter();
  const { uid, data, invalidate } = useEmployerProfile();
  const c: any = data ?? {};
  const { control, handleSubmit, formState } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema) as Resolver<ContactInput>,
    defaultValues: {
      contact_name: c.contact_name ?? "",
      contact_email: c.contact_email ?? "",
      contact_phone: c.contact_phone ?? "",
    },
  });

  const onSubmit = handleSubmit(async (v) => {
    if (!uid) return;
    await supabase
      .from("employer_profiles")
      .update({
        contact_name: v.contact_name,
        contact_email: v.contact_email || null,
        contact_phone: v.contact_phone,
      })
      .eq("profile_id", uid);
    invalidate();
    router.back();
  });

  return (
    <Screen scroll>
      <Display style={{ fontSize: 22 }}>Contact</Display>
      <Controller
        control={control}
        name="contact_name"
        render={({ field, fieldState }) => (
          <Input
            label="Primary contact name"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="contact_email"
        render={({ field, fieldState }) => (
          <Input
            label="Contact email"
            autoCapitalize="none"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="contact_phone"
        render={({ field, fieldState }) => (
          <Input
            label="Contact phone"
            value={field.value ?? ""}
            onChangeText={(text) => field.onChange(text.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            error={fieldState.error?.message}
          />
        )}
      />
      <Button label="Save" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
