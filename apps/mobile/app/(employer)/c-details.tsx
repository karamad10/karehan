import { useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { companyDetailsSchema, type CompanyDetailsInput } from "@talentsouq/shared";
import { Input, Button, Avatar, CityCountryField, SearchSelectField, Text, FormLayout, FormSection, SaveBar } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { uploadPublicImage } from "../../src/profile/storage";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";
import { COMPANY_INDUSTRIES, COMPANY_SIZES, companySizeLabel } from "../../src/employer/companyOptions";
import { errorText } from "../../src/lib/userError";

export default function CompanyDetails() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const theme = useTheme();
  const { uid, data, invalidate } = useEmployerProfile();
  const c: any = data ?? {};
  // A freshly uploaded logo, else the saved one (derived, so a cold start that
  // loads the profile after mount still shows it).
  const [uploadedLogo, setLogo] = useState<string | undefined>(undefined);
  const logo = uploadedLogo ?? (c.logo_url as string | undefined) ?? undefined;
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const { control, handleSubmit, formState } = useForm<CompanyDetailsInput>({
    resolver: zodResolver(companyDetailsSchema) as Resolver<CompanyDetailsInput>,
    defaultValues: {
      company_name: c.company_name ?? "",
      industry: c.industry ?? "",
      size: c.size ?? "",
      hq_location: c.hq_location ?? "",
      website: c.website ?? "",
    },
    // `values`, not only `defaultValues`: on a cold start the profile is still
    // loading when this screen mounts, and a form filled once from `undefined`
    // stayed blank — then Save wrote those blanks over the real data.
    // `keepDirtyValues` keeps anything already typed when the data arrives.
    values: data
      ? {
        company_name: c.company_name ?? "",
        industry: c.industry ?? "",
        size: c.size ?? "",
        hq_location: c.hq_location ?? "",
        website: c.website ?? "",
        }
      : undefined,
    resetOptions: { keepDirtyValues: true },
  });

  const pickLogo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (r.canceled || !uid) return;
    setUploadingLogo(true);
    try {
      const url = await uploadPublicImage("company-logos", uid, r.assets[0].uri);
      setLogo(url);
      const { error } = await supabase.from("employer_profiles").update({ logo_url: url }).eq("profile_id", uid);
      if (error) throw error;
      invalidate();
    } catch (e: any) {
      Alert.alert(t("Couldn't upload the photo"), errorText(e, t));
    } finally { setUploadingLogo(false); }
  };

  const save = () =>
    new Promise<boolean>((resolve) => {
      void handleSubmit(
        async (v) => {
          if (!uid) return resolve(false);
          const { error } = await supabase
            .from("employer_profiles")
            .update({
              company_name: v.company_name,
              industry: v.industry,
              size: v.size,
              hq_location: v.hq_location,
              website: v.website || null,
            })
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
      title="Company details"
      hint="How your company appears on job posts and your career page."
      footer={<SaveBar dirty={formState.isDirty} onSave={save} onDone={() => router.back()} />}
    >
      {/* The logo leads, large enough to judge, with a real button beside it
          instead of a small "Change logo" caption under a thumbnail. */}
      <FormSection>
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: theme.spacing.md }}>
          <Avatar uri={logo} monogram={(c.company_name?.[0] ?? "C").toUpperCase()} size={72} logo />
          <View style={{ flex: 1, gap: theme.spacing.sm, alignItems: isRTL ? "flex-end" : "flex-start" }}>
            <Text style={{ color: theme.color.muted, fontSize: theme.font.size.meta, lineHeight: theme.font.line.meta }}>
              Square logo, at least 256 × 256.
            </Text>
            {uploadingLogo ? (
              <ActivityIndicator color={theme.color.primary} />
            ) : (
              <Button label={logo ? "Change logo" : "Upload logo"} icon="image" variant="secondary" size="sm" onPress={pickLogo} />
            )}
          </View>
        </View>
      </FormSection>

      <FormSection title="Company">
        <Controller
          control={control}
          name="company_name"
          render={({ field, fieldState }) => (
            <Input label="Company name" value={field.value} onChangeText={field.onChange} autoCapitalize="words" error={fieldState.error?.message} />
          )}
        />
        <Controller
          control={control}
          name="industry"
          render={({ field }) => (
            <SearchSelectField label="Industry" value={field.value ?? undefined} options={COMPANY_INDUSTRIES.map((value) => ({ value, label: t(value) }))} onChange={(value) => field.onChange(value ?? "")} searchPlaceholder="Search industries" />
          )}
        />
        <Controller
          control={control}
          name="size"
          render={({ field }) => (
            <SearchSelectField label="Company size" value={field.value ?? undefined} options={COMPANY_SIZES.map((value) => ({ value, label: companySizeLabel(value, t) ?? value }))} onChange={(value) => field.onChange(value ?? "")} />
          )}
        />
      </FormSection>

      <FormSection title="Location">
        <Controller
          control={control}
          name="hq_location"
          render={({ field }) => (
            <CityCountryField cityLabel="Headquarters city" countryLabel="Headquarters country" value={field.value ?? ""} onChange={field.onChange} />
          )}
        />
      </FormSection>

      <FormSection title="Online">
        <Controller
          control={control}
          name="website"
          render={({ field, fieldState }) => (
            <Input label="Website" keyboardType="url" autoCapitalize="none" placeholder="https://yourcompany.com" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />
          )}
        />
      </FormSection>
    </FormLayout>
  );
}
