import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

/** One quiet navigation row: icon, label, optional note, chevron. Used in settings-style lists. */
export function SettingsRow({
  icon, label, onPress, note,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  note?: string;
}) {
  const t = useTheme();
  const { t: translate, isRTL } = useI18n();
  const disabled = !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: isRTL ? "row-reverse" : "row",
        alignItems: "center",
        gap: t.spacing.ms,
        paddingVertical: t.spacing.ms,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={t.icon.sm} color={t.color.muted} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text raw style={{ fontSize: t.font.size.body, color: t.color.ink, fontFamily: t.font.family.ui }}>
          {translate(label)}
        </Text>
        {note ? (
          <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{translate(note)}</Text>
        ) : null}
      </View>
      {disabled ? null : (
        <Icon name="next" size={t.icon.xs} color={t.color.muted} />
      )}
    </Pressable>
  );
}
