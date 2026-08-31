import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, Switch, TextInput, View } from "react-native";
import { SymbolView } from "expo-symbols";
import * as ImagePicker from "expo-image-picker";
import { Card, Chip, Icon, IconButton, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useCreatePost } from "./usePosts";
import { POST_MAX_CHARS, POST_MAX_IMAGES } from "./types";

/**
 * The expanded composer.
 *
 * Lifted wholesale out of HomeFeed. It is unchanged in behaviour, but the draft
 * state (body, images, layout, highlight, upload progress) now lives here
 * instead of in the screen — previously every keystroke re-rendered HomeFeed,
 * which re-ran mixFeed and rebuilt the FlatList header and every row's
 * callbacks while the user was typing.
 */
export function PostComposer({
  showPremium,
  canHighlight,
  openWithPicker,
  onClose,
}: {
  showPremium: boolean;
  canHighlight: boolean;
  /** Opened via the "add photo" affordance — launch the picker immediately. */
  openWithPicker?: boolean;
  onClose: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const createPost = useCreatePost();
  const [body, setBody] = useState("");
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [imageLayout, setImageLayout] = useState<"cropped" | "large">("cropped");
  const [highlighted, setHighlighted] = useState(false);
  const [uploadInfo, setUploadInfo] = useState<{ done: number; total: number } | null>(null);

  const remaining = POST_MAX_IMAGES - imageUris.length;
  const pickImage = async () => {
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
    });
    if (!result.canceled) {
      setImageUris((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, POST_MAX_IMAGES));
    }
  };

  // Fire the picker once on mount when the composer was opened by the photo
  // button. A ref, not a dep on pickImage, so a re-render cannot re-launch it.
  const launched = useRef(false);
  useEffect(() => {
    if (openWithPicker && !launched.current) {
      launched.current = true;
      pickImage();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot on mount
  }, [openWithPicker]);

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= imageUris.length) return;
    setImageUris((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const publish = async () => {
    try {
      await createPost.mutateAsync({
        body,
        imageUris,
        imageLayout,
        highlighted: highlighted && canHighlight,
        onProgress: (done, total) => setUploadInfo({ done, total }),
      });
      // Only clear the draft AFTER a confirmed publish, so a failure never
      // discards typed content (audit #16b).
      setBody("");
      setImageUris([]);
      setImageLayout("cropped");
      setHighlighted(false);
      onClose();
      Alert.alert(i18n.t("Published"));
    } catch (error: any) {
      Alert.alert(i18n.t("Couldn't publish"), error?.message ?? i18n.t("Please try again."));
    } finally {
      setUploadInfo(null);
    }
  };

  const row = i18n.isRTL ? "row-reverse" : "row";

  return (
    <Card style={{ gap: t.spacing.sm }}>
      <TextInput
        autoFocus
        accessibilityLabel={i18n.t("Write a post")}
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={POST_MAX_CHARS}
        placeholder={i18n.t("Share hiring updates, career wins, or job-search advice.")}
        placeholderTextColor={t.color.muted}
        style={{
          minHeight: 62,
          maxHeight: 110,
          color: t.color.ink,
          fontFamily: t.font.family.ui,
          fontSize: t.font.size.body,
          textAlignVertical: "top",
          textAlign: i18n.isRTL ? "right" : "left",
        }}
      />
      {/* Live counter; warns in the last 10% and is hard-capped by maxLength. */}
      <Text
        raw
        style={{
          alignSelf: i18n.isRTL ? "flex-start" : "flex-end",
          fontSize: t.font.size.micro,
          color: body.length >= POST_MAX_CHARS * 0.9 ? t.color.danger : t.color.muted,
        }}
      >
        {body.length}/{POST_MAX_CHARS}
      </Text>
      {imageUris.length ? (
        <View style={{ gap: t.spacing.sm }}>
          <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.sm }}>
            {imageUris.map((uri, index) => (
              <View key={`${uri}-${index}`} style={{ width: 72, gap: t.spacing.xs }}>
                <View>
                  <Image source={{ uri }} style={{ width: 72, height: 72, borderRadius: t.radius.sm, backgroundColor: t.color.line }} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={i18n.t("Remove image")}
                    onPress={() => setImageUris((prev) => prev.filter((_, i) => i !== index))}
                    hitSlop={6}
                    style={{
                      position: "absolute",
                      top: -8,
                      right: -8,
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      backgroundColor: t.color.surface,
                      borderWidth: 1.5,
                      borderColor: t.color.line,
                      alignItems: "center",
                      justifyContent: "center",
                      shadowColor: "#000",
                      shadowOpacity: 0.15,
                      shadowRadius: 3,
                      shadowOffset: { width: 0, height: 1 },
                      elevation: 2,
                    }}
                  >
                    <Icon name="close" size={13} color={t.color.danger} />
                  </Pressable>
                </View>
                {imageUris.length > 1 ? (
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <IconButton
                      icon="chevronLeft"
                      label="Move left"
                      tone="primary"
                      disabled={index === 0}
                      onPress={() => moveImage(index, index - 1)}
                    />
                    <IconButton
                      icon="chevronRight"
                      label="Move right"
                      tone="primary"
                      disabled={index === imageUris.length - 1}
                      onPress={() => moveImage(index, index + 1)}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </View>
          {uploadInfo ? (
            <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
              {i18n.t("Uploading…")} {uploadInfo.done}/{uploadInfo.total}
            </Text>
          ) : null}
          <View style={{ flexDirection: row, gap: t.spacing.xs }}>
            {(["cropped", "large"] as const).map((layout) => (
              <Chip
                key={layout}
                label={i18n.t(layout === "cropped" ? "Cropped" : "Large")}
                selected={imageLayout === layout}
                onPress={() => setImageLayout(layout)}
              />
            ))}
          </View>
        </View>
      ) : null}
      {showPremium ? (
        <View style={{ gap: t.spacing.xs }}>
          <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between", gap: t.spacing.md }}>
            <Text style={{ flex: 1 }}>Premium highlight</Text>
            <Switch
              value={highlighted && canHighlight}
              disabled={!canHighlight}
              onValueChange={setHighlighted}
              trackColor={{ true: t.color.accent, false: t.color.line }}
              thumbColor="#fff"
            />
          </View>
          {!canHighlight ? (
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
              Highlights are available on eligible organization plans.
            </Text>
          ) : null}
        </View>
      ) : null}
      <View
        style={{
          borderTopColor: t.color.line,
          borderTopWidth: 1,
          marginHorizontal: -t.spacing.md,
          paddingHorizontal: t.spacing.md,
          paddingTop: t.spacing.sm,
          flexDirection: row,
          justifyContent: "space-between",
          alignItems: "center",
          gap: t.spacing.sm,
        }}
      >
        <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={i18n.t("Add image")}
            onPress={pickImage}
            style={{
              width: 40,
              height: 40,
              borderRadius: t.radius.pill,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.color.primaryTint,
            }}
          >
            <SymbolView
              name={{ ios: "photo", android: "image", web: "image" }}
              tintColor={t.color.primaryDeep}
              size={20}
              style={{ width: 20, height: 20 }}
            />
          </Pressable>
          {/* There was no way out of the composer once it was open, short of
              publishing — the prompt only toggled one direction. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={i18n.t("Cancel")}
            onPress={onClose}
            style={({ pressed }) => ({
              minHeight: 40,
              justifyContent: "center",
              paddingHorizontal: t.spacing.sm,
              borderRadius: t.radius.pill,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              Cancel
            </Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !body.trim() || createPost.isPending }}
          disabled={!body.trim() || createPost.isPending}
          onPress={publish}
          style={{
            minWidth: 96,
            minHeight: 40,
            borderRadius: t.radius.pill,
            backgroundColor: !body.trim() ? t.color.line : t.color.primary,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: t.spacing.md,
          }}
        >
          {createPost.isPending ? (
            <ActivityIndicator color={t.color.onPrimary} />
          ) : (
            <Text
              raw
              style={{
                color: !body.trim() ? t.color.muted : t.color.onPrimary,
                fontFamily: t.font.family.uiBold,
                fontSize: t.font.size.meta,
              }}
            >
              {i18n.t("Post")}
            </Text>
          )}
        </Pressable>
      </View>
    </Card>
  );
}
