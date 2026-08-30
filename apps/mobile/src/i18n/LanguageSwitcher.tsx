import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "../ui/Text";
import { languageNames, languages, type Language } from "./translations";
import { useI18n } from "./useI18n";

export function LanguageSwitcher() {
  const theme = useTheme();
  const { language, setLanguage, t, isRTL } = useI18n();

  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text raw style={{ fontSize: theme.font.size.meta, color: theme.color.muted }}>{t("Language")}</Text>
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
        {languages.map((option: Language) => {
          const selected = option === language;
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setLanguage(option)}
              style={{
                flex: 1,
                borderRadius: theme.radius.sm,
                paddingVertical: 9,
                alignItems: "center",
                backgroundColor: selected ? theme.color.primary : "transparent",
              }}
            >
              <Text
                raw
                style={{
                  color: selected ? theme.color.onPrimary : theme.color.ink,
                  fontSize: theme.font.size.meta,
                  fontFamily: theme.font.family.uiBold,
                }}
              >
                {languageNames[option]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
