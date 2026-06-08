import { useState } from "react";
import { Pressable } from "react-native";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { companyDetailsSchema, type CompanyDetailsInput } from "@karehan/shared";
import { Screen, Display, Input, Button, Avatar, Text } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { uploadPublicImage } from "../../src/profile/storage";

export default function CompanyDetails() {
  const router = useRouter();
  const { uid, data, invalidate } = useEmployerProfile();
  const c: any = data ?? {};
  const [logo, setLogo] = useState<string | undefined>(c.logo_url ?? undefined);
  const { control, handleSubmit, formState } = useForm<CompanyDetailsInput>({
    resolver: zodResolver(companyDetailsSchema) as Resolver<CompanyDetailsInput>,
    defaultValues: {
      company_name: c.company_name ?? "",
      industry: c.industry ?? "",
      size: c.size ?? "",
      hq_location: c.hq_location ?? "",
      website: c.website ?? "",
    },
  });

  const pickLogo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!r.canceled && uid) {
      setLogo(await uploadPublicImage("company-logos", uid, r.assets[0].uri));
    }
  };

  const onSubmit = handleSubmit(async (v) => {
    if (!uid) return;
    await supabase
      .from("employer_profiles")
      .update({
        logo_url: logo ?? null,
        company_name: v.company_name,
        industry: v.industry,
        size: v.size,
        hq_location: v.hq_location,
        website: v.website || null,
      })
      .eq("profile_id", uid);
    invalidate();
    router.back();
  });

  return (
    <Screen>
      <Display style={{ fontSize: 22 }}>Company details</Display>
      <Pressable onPress={pickLogo} style={{ alignSelf: "flex-start" }}>
        <Avatar uri={logo} monogram={(c.company_name?.[0] ?? "C").toUpperCase()} />
        <Text style={{ color: "#2B3A67", fontSize: 12, marginTop: 4 }}>Change logo</Text>
      </Pressable>
      <Controller
        control={control}
        name="company_name"
        render={({ field, fieldState }) => (
          <Input
            label="Company name"
            value={field.value}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="industry"
        render={({ field }) => (
          <Input label="Industry" value={field.value ?? ""} onChangeText={field.onChange} />
        )}
      />
      <Controller
        control={control}
        name="size"
        render={({ field }) => (
          <Input label="Company size" value={field.value ?? ""} onChangeText={field.onChange} />
        )}
      />
      <Controller
        control={control}
        name="hq_location"
        render={({ field }) => (
          <Input label="Headquarters" value={field.value ?? ""} onChangeText={field.onChange} />
        )}
      />
      <Controller
        control={control}
        name="website"
        render={({ field, fieldState }) => (
          <Input
            label="Website"
            autoCapitalize="none"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Button label="Save" accent="employer" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
