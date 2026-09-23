import { Pressable, View } from "react-native";
import { Icon, Text } from "../ui";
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
 *
 * It leads with a pencil rather than the user's avatar: the avatar was a 40pt
 * monogram block of the viewer's own initials, which is decoration, not
 * information — and it made this row the second place on the screen shouting
 * the same two letters. Dropping it also drops a query from the home header.
 */
export function ComposerPrompt({
  onPress,
  onPickImage,
}: {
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
      <Icon name="edit" size={t.icon.md} color={t.color.muted} />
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
        hitSlop={8}
        style={({ pressed }) => ({
          width: 40,
          height: 40,
          borderRadius: t.radius.pill,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed ? t.color.surface2 : "transparent",
        })}
      >
        <Icon name="image" size={t.icon.md} color={t.color.muted} />
      </Pressable>
    </View>
  );
}
