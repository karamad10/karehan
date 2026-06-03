import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { contactSchema } from "@karehan/shared";
import { Screen, Display, Input, Button } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";

type ContactInput = {
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
};

export default function CompanyContact() {
  const router = useRouter();
  const { uid, data, invalidate } = useEmployerProfile();
  const c: any = data ?? {};
  const { control, handleSubmit, formState } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema) as any,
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
    <Screen>
      <Display style={{ fontSize: 22 }}>Contact</Display>
      <Controller
        control={control}
        name="contact_name"
        render={({ field }) => (
          <Input
            label="Primary contact name"
            value={field.value ?? ""}
            onChangeText={field.onChange}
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
        render={({ field }) => (
          <Input
            label="Contact phone"
            value={field.value ?? ""}
            onChangeText={field.onChange}
          />
        )}
      />
      <Button label="Save" accent="employer" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
