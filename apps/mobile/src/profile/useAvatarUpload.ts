import { useState } from "react";
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useI18n } from "../i18n/useI18n";
import { uploadPublicImage } from "./storage";
import { errorText } from "../lib/userError";

/** After the picker's JPEG re-encode; the avatars bucket itself has no limit. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/heic", "image/heif", "image/webp"];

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
  /** The newest uploaded URL, so a screen can show the photo before its data reloads. */
  const [lastUrl, setLastUrl] = useState<string | null | undefined>(undefined);

  async function process(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !uid) return;
    const asset = result.assets[0];
    // Checked before uploading, with a reason the person can act on. The
    // picker re-encodes to JPEG at quality 0.6, so a photo over the limit
    // here is a very large original.
    if (asset.mimeType && !SUPPORTED_IMAGE_TYPES.includes(asset.mimeType.toLowerCase())) {
      Alert.alert(t("This photo format isn't supported"), t("Choose a JPG, PNG or HEIC photo."));
      return;
    }
    if ((asset.fileSize ?? 0) > MAX_PHOTO_BYTES) {
      Alert.alert(
        t("This photo is too large"),
        t("That photo is {size} MB. The limit is {max} MB.", {
          size: ((asset.fileSize ?? 0) / (1024 * 1024)).toFixed(1),
          max: MAX_PHOTO_BYTES / (1024 * 1024),
        }),
      );
      return;
    }
    setUploading(true);
    try {
      const url = await uploadPublicImage(bucket, uid, asset.uri);
      await persist(url);
      setLastUrl(url);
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
      setLastUrl(null);
    } catch (e: any) {
      Alert.alert(t("Couldn't remove the photo"), errorText(e, t));
    } finally {
      setUploading(false);
    }
  }

  return { uploading, lastUrl, changePhoto, takePhoto, remove };
}
