import { useState } from "react";
import { Pressable, Alert } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { aboutSchema, type AboutInput } from "@talentsouq/shared";
import { Screen, Display, Input, Button, Avatar, Text, CvUploadField, PhoneInput, CountrySelect } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useCvUpload } from "../../src/profile/useCvUpload";
import { uploadPublicImage } from "../../src/profile/storage";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";
import { errorText } from "../../src/lib/userError";

export default function EditAbout() {
  const router = useRouter();
  const { t } = useI18n();
  const theme = useTheme();
  const { uid, data, invalidate } = useSeekerProfile();
  const cvUpload = useCvUpload();
  const [photo, setPhoto] = useState<string | undefined>(
    data?.base?.avatar_url ?? undefined,
  );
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

  const pickPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      // Use the new non-deprecated array form instead of MediaTypeOptions.Images
      mediaTypes: ["images"],
      quality: 0.6,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (r.canceled || !uid) return;
    try {
      const url = await uploadPublicImage("avatars", uid, r.assets[0].uri);
      setPhoto(url);
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", uid);
      if (error) throw error;
      invalidate();
    } catch (e: any) {
      Alert.alert(t("Couldn't upload the photo"), errorText(e, t));
    }
  };

  const onSubmit = handleSubmit(async (v) => {
    if (!uid) return;
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ avatar_url: photo ?? null })
      .eq("id", uid);
    const { error: seekerError } = await supabase
      .from("job_seeker_profiles")
      .update({
        headline: v.headline,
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
      <Pressable accessibilityRole="button" onPress={pickPhoto} hitSlop={theme.spacing.sm} style={{ alignSelf: "flex-start" }}>
        <Avatar
          uri={photo}
          monogram={(data?.base?.full_name?.[0] ?? "U").toUpperCase()}
        />
        <Text style={{ color: theme.color.primary, fontSize: theme.font.size.meta, lineHeight: theme.font.line.meta, marginTop: theme.spacing.xs }}>
          Change photo
        </Text>
      </Pressable>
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
