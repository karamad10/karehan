import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Avatar, Sheet, Text, type SheetAction } from "../ui";
import { useTheme } from "../theme/useTheme";
import { supabase } from "../lib/supabase";
import { useAvatarUpload } from "./useAvatarUpload";

/**
 * The seeker's photo with "Change photo" under it, opening camera / library /
 * remove. The profile editor and the setup flow each had their own picker:
 * library only, no size or format check, and a photo that only appeared after
 * the whole form was saved. They share this one now, and the photo is saved
 * the moment it is picked.
 */
export function AvatarPicker({
  uid,
  avatarUrl,
  name,
  onSaved,
}: {
  uid?: string;
  avatarUrl?: string | null;
  name?: string | null;
  onSaved: () => void;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const avatar = useAvatarUpload({
    uid,
    bucket: "avatars",
    persist: async (url) => {
      if (!uid) return;
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", uid);
      if (error) throw error;
      onSaved();
    },
  });
  // Shown straight away; the profile query catches up a moment later.
  const shown = avatar.lastUrl !== undefined ? avatar.lastUrl : avatarUrl;

  const actions: SheetAction[] = [
    { label: "Take photo", icon: "camera", onPress: avatar.takePhoto },
    { label: "Choose from library", icon: "image", onPress: avatar.changePhoto },
    ...(shown ? [{ label: "Remove photo", icon: "trash", onPress: avatar.remove, destructive: true } as SheetAction] : []),
  ];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change photo"
        onPress={() => setOpen(true)}
        disabled={avatar.uploading}
        hitSlop={t.spacing.sm}
        style={{ alignSelf: "flex-start" }}
      >
        <View>
          <Avatar uri={shown ?? undefined} monogram={(name?.trim()?.[0] ?? "U").toUpperCase()} />
          {avatar.uploading ? (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ActivityIndicator color={t.color.primary} />
            </View>
          ) : null}
        </View>
        <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, marginTop: t.spacing.xs }}>
          {shown ? "Change photo" : "Add photo"}
        </Text>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Profile photo" actions={actions} />
    </>
  );
}
