import { useState } from "react";
import { Pressable, Alert } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { aboutSchema, type AboutInput } from "@talentsouq/shared";
import { Screen, Display, Input, Button, Avatar, Text } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { uploadPublicImage, uploadCv } from "../../src/profile/storage";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";

export default function EditAbout() {
  const router = useRouter();
  const { t } = useI18n();
  const theme = useTheme();
  const { uid, data, invalidate } = useSeekerProfile();
  const [photo, setPhoto] = useState<string | undefined>(
    data?.base?.avatar_url ?? undefined,
  );
  const { control, handleSubmit, formState } = useForm<AboutInput>({
    resolver: zodResolver(aboutSchema),
    defaultValues: {
      headline: data?.seeker?.headline ?? "",
      bio: data?.seeker?.bio ?? "",
      location: data?.seeker?.location ?? "",
      phone: data?.seeker?.phone ?? "",
    },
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
      Alert.alert(t("Couldn't upload the photo"), e?.message ?? t("Please try again."));
    }
  };

  const pickCv = async () => {
    const r = await DocumentPicker.getDocumentAsync({
      type: "application/pdf",
      copyToCacheDirectory: true,
    });
    if (r.canceled || !uid) return;
    const file = r.assets[0];
    if ((file.size ?? 0) > 5 * 1024 * 1024) {
      Alert.alert(t("File too large"), t("CV must be 5 MB or smaller."));
      return;
    }
    try {
      const path = await uploadCv(uid, file.uri);
      const { error } = await supabase
        .from("job_seeker_profiles")
        .update({ cv_url: path })
        .eq("profile_id", uid);
      if (error) throw error;
      invalidate();
      Alert.alert(t("CV uploaded"));
    } catch (e: any) {
      Alert.alert(t("Couldn't upload the CV"), e?.message ?? t("Please try again."));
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
        phone: v.phone,
      })
      .eq("profile_id", uid);
    const error = profileError ?? seekerError;
    if (error) { Alert.alert(t("Couldn't save"), error.message); return; }
    invalidate();
    router.back();
  });

  return (
    <Screen scroll>
      <Display style={{ fontSize: 22 }}>Edit profile</Display>
      <Pressable onPress={pickPhoto} style={{ alignSelf: "flex-start" }}>
        <Avatar
          uri={photo}
          monogram={(data?.base?.full_name?.[0] ?? "U").toUpperCase()}
        />
        <Text style={{ color: theme.color.primary, fontSize: 13, marginTop: 4 }}>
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
        name="location"
        render={({ field, fieldState }) => (
          <Input
            label="Location"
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
          <Input
            label="Phone"
            value={field.value ?? ""}
            // Number-only: strip anything that isn't a digit as the user types.
            onChangeText={(text) => field.onChange(text.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            error={fieldState.error?.message}
          />
        )}
      />
      <Button
        label={
          data?.seeker?.cv_url
            ? "Replace CV"
            : "Upload CV (PDF, ≤5 MB)"
        }
       
        onPress={pickCv}
      />
      <Button
        label="Save"
        loading={formState.isSubmitting}
        onPress={onSubmit}
      />
    </Screen>
  );
}
