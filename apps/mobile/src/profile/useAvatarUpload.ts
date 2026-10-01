import { useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useI18n } from "../i18n/useI18n";
import { uploadPublicImage } from "./storage";
import { errorText } from "../lib/userError";

// Shared avatar/logo picker for the profile sheet (audit #10). Handles camera +
// gallery, crop (allowsEditing) and compression (quality), then persists the URL
// via the caller's `persist` (which writes the right table + invalidates).
export function useAvatarUpload({
  uid,
  bucket,
  persist,
}: {
  uid?: string;
  bucket: "avatars" | "company-logos";
  persist: (url: string | null) => Promise<void>;
}) {
  const { t } = useI18n();
  const [uploading, setUploading] = useState(false);

  async function process(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !uid) return;
    setUploading(true);
    try {
      const url = await uploadPublicImage(bucket, uid, result.assets[0].uri);
      await persist(url);
    } catch (e: any) {
      Alert.alert(t("Couldn't upload the photo"), errorText(e, t));
    } finally {
      setUploading(false);
    }
  }

  async function changePhoto() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6, allowsEditing: true, aspect: [1, 1] });
    await process(r);
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(t("Camera access needed"), t("Enable camera access in Settings to take a photo."));
      return;
    }
    const r = await ImagePicker.launchCameraAsync({ quality: 0.6, allowsEditing: true, aspect: [1, 1] });
    await process(r);
  }

  async function remove() {
    if (!uid) return;
    setUploading(true);
    try {
      await persist(null);
    } catch (e: any) {
      Alert.alert(t("Couldn't remove the photo"), errorText(e, t));
    } finally {
      setUploading(false);
    }
  }

  return { uploading, changePhoto, takePhoto, remove };
}
