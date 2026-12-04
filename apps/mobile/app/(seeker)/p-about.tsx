import { useState } from "react";
import { Alert } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { aboutSchema, formatHeadline, type AboutInput } from "@talentsouq/shared";
import { Screen, Display, Input, Button, CvUploadField, PhoneInput, CountrySelect } from "../../src/ui";
import { AvatarPicker } from "../../src/profile/AvatarPicker";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useCvUpload } from "../../src/profile/useCvUpload";
import { useI18n } from "../../src/i18n/useI18n";
import { errorText } from "../../src/lib/userError";

export default function EditAbout() {
  const router = useRouter();
  const { t } = useI18n();
  const { uid, data, invalidate } = useSeekerProfile();
  const cvUpload = useCvUpload();
  // The name lives on `profiles`, not in the seeker form schema. Email
  // sign-ups were never asked for it, which is why their profile header said
  // "Your profile" instead of their name.
  const [fullName, setFullName] = useState<string | null>(null);
  const nameValue = fullName ?? data?.base?.full_name ?? "";
  const [nameError, setNameError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<AboutInput>({
    resolver: zodResolver(aboutSchema),
    defaultValues: {
      headline: data?.seeker?.headline ?? "",
      bio: data?.seeker?.bio ?? "",
      location: data?.seeker?.location ?? "",
      country_code: data?.seeker?.country_code ?? "",
      phone: data?.seeker?.phone ?? "",
    },
    // `values`, not only `defaultValues`: on a cold start the profile is still
    // loading when this screen mounts, and a form filled once from `undefined`
    // stayed blank — then Save wrote those blanks over the real data.
    // `keepDirtyValues` keeps anything already typed when the data arrives.
    values: data?.seeker
      ? {
        headline: data?.seeker?.headline ?? "",
        bio: data?.seeker?.bio ?? "",
        location: data?.seeker?.location ?? "",
        country_code: data?.seeker?.country_code ?? "",
        phone: data?.seeker?.phone ?? "",
        }
      : undefined,
    resetOptions: { keepDirtyValues: true },
  });

  const onSubmit = handleSubmit(async (v) => {
    if (!uid) return;
    const name = nameValue.replace(/\s+/g, " ").trim();
    if (name.length < 2) { setNameError(t("Enter your full name")); return; }
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ full_name: name.slice(0, 120) })
      .eq("id", uid);
    const { error: seekerError } = await supabase
      .from("job_seeker_profiles")
      .update({
        headline: v.headline ? formatHeadline(v.headline) : v.headline,
        bio: v.bio,
        location: v.location,
        country_code: v.country_code || null,
        phone: v.phone,
      })
      .eq("profile_id", uid);
    const error = profileError ?? seekerError;
    if (error) { Alert.alert(t("Couldn't save"), errorText(error, t)); return; }
    invalidate();
    router.back();
  });

  return (
    <Screen scroll>
      <Display style={{ fontSize: 22 }}>Edit profile</Display>
      <AvatarPicker uid={uid} avatarUrl={data?.base?.avatar_url} name={nameValue} onSaved={invalidate} />
      <Input
        label="Full name"
        value={nameValue}
        onChangeText={(v) => { setNameError(undefined); setFullName(v); }}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={120}
        error={nameError}
      />
      <Controller
        control={control}
        name="headline"
        render={({ field, fieldState }) => (
          <Input
            label="Headline"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="bio"
        render={({ field, fieldState }) => (
          <Input
            label="About"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            multiline
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="country_code"
        render={({ field, fieldState }) => (
          <CountrySelect
            label="Country"
            value={field.value ?? ""}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="location"
        render={({ field, fieldState }) => (
          <Input
            label="City"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="phone"
        render={({ field, fieldState }) => (
          <PhoneInput
            label="Phone"
            value={field.value ?? ""}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <CvUploadField cv={cvUpload} />
      <Button
        label="Save"
        loading={formState.isSubmitting}
        disabled={!data?.seeker}
        onPress={onSubmit}
      />
    </Screen>
  );
}
