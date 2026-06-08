import { TextInput, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

type Props = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: "none" | "sentences";
  keyboardType?: "default" | "email-address";
};

export function Input({ label, error, ...input }: Props) {
  const t = useTheme();
  const i18n = useI18n();
  const translatedLabel = i18n.t(label);
  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.sm, color: t.color.muted }}>{translatedLabel}</Text>
      <TextInput
        accessibilityLabel={translatedLabel}
        style={{
          borderWidth: 1, borderColor: error ? t.color.danger : t.color.border,
          borderRadius: t.radius.sm, padding: t.spacing.sm, backgroundColor: t.color.surface,
          textAlign: i18n.isRTL ? "right" : "left",
          writingDirection: i18n.isRTL ? "rtl" : "ltr",
        }}
        {...input}
      />
      {error ? <Text raw style={{ color: t.color.danger, fontSize: t.font.sm }}>{error}</Text> : null}
    </View>
  );
}
