import { Pressable, View } from "react-native";
import { useTheme, useThemePreference } from "./useTheme";
import { type ThemePreference } from "./ThemeProvider";
import { Text } from "../ui/Text";
import { useI18n } from "../i18n/useI18n";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function ThemeSwitcher({ hideLabel = false }: { hideLabel?: boolean }) {
  const theme = useTheme();
  const { preference, setPreference } = useThemePreference();
  const { t, isRTL } = useI18n();

  return (
    <View style={{ gap: theme.spacing.xs }}>
      {hideLabel ? null : (
        <Text raw style={{ fontSize: theme.font.size.meta, color: theme.color.muted }}>{t("Appearance")}</Text>
      )}
      <View
        style={{
          alignSelf: "stretch",
          flexDirection: isRTL ? "row-reverse" : "row",
          backgroundColor: theme.color.surface,
          borderColor: theme.color.line,
          borderWidth: 1,
          borderRadius: theme.radius.md,
          padding: 4,
          gap: 4,
        }}
      >
        {OPTIONS.map(({ value, label }) => {
          const selected = value === preference;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setPreference(value)}
              style={{
                flex: 1,
                borderRadius: theme.radius.sm,
                paddingVertical: 9,
                alignItems: "center",
                backgroundColor: selected ? theme.color.primary : "transparent",
              }}
            >
              <Text
                style={{
                  color: selected ? theme.color.onPrimary : theme.color.ink,
                  fontSize: theme.font.size.meta,
                  fontFamily: theme.font.family.uiBold,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
