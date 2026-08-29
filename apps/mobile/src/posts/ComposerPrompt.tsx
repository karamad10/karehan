import { Pressable, View } from "react-native";
import { Avatar, Icon, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";

/**
 * The collapsed composer.
 *
 * The old one was a permanently-mounted box — a multiline TextInput, a live
 * character counter, an image tray, a premium switch and a toolbar — roughly
 * 175pt of write-a-post chrome sitting above the feed on every visit, including
 * for job seekers who open this screen to read rather than publish.
 *
 * This is a single 56pt row that opens the real composer on tap. Same
 * capability, a tenth of the footprint.
 */
export function ComposerPrompt({
  avatarUrl,
  name,
  onPress,
  onPickImage,
}: {
  avatarUrl?: string | null;
  name: string;
  onPress: () => void;
  onPickImage: () => void;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const row = isRTL ? "row-reverse" : "row";
  return (
    <View
      style={{
        flexDirection: row,
        alignItems: "center",
        gap: t.spacing.ms,
        backgroundColor: t.color.surface,
        borderColor: t.color.line,
        borderWidth: 1,
        borderRadius: t.radius.lg,
        paddingHorizontal: t.spacing.md,
        minHeight: 56,
      }}
    >
      <Avatar uri={avatarUrl} monogram={(name[0] ?? "?").toUpperCase()} size="sm" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("Write a post")}
        onPress={onPress}
        style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
      >
        <Text
          numberOfLines={1}
          style={{ color: t.color.subtle, fontSize: t.font.size.body, lineHeight: t.font.line.body }}
        >
          Share an update
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("Add image")}
        onPress={onPickImage}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon name="image" size={20} color={t.color.muted} />
      </Pressable>
    </View>
  );
}
