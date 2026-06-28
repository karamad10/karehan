import { useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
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
  keyboardType?: "default" | "email-address" | "number-pad";
  placeholder?: string;
  maxLength?: number;
  multiline?: boolean;
  // Native credential/email autofill (iOS Keychain + Android Autofill framework).
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  autoCorrect?: boolean;
  returnKeyType?: TextInputProps["returnKeyType"];
};

export function Input({ label, error, multiline, ...input }: Props) {
  const t = useTheme();
  const i18n = useI18n();
  const [focused, setFocused] = useState(false);
  const translatedLabel = i18n.t(label);
  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
        {translatedLabel}
      </Text>
      <TextInput
        accessibilityLabel={translatedLabel}
        placeholderTextColor={t.color.muted}
        multiline={multiline}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          borderWidth: 1.5,
          borderColor: error ? t.color.danger : focused ? t.color.primary : "transparent",
          borderRadius: t.radius.md, paddingVertical: 14, paddingHorizontal: 15,
          backgroundColor: t.color.surface2,
          fontSize: t.font.md, fontFamily: t.font.family.ui, color: t.color.ink,
          textAlign: i18n.isRTL ? "right" : "left",
          writingDirection: i18n.isRTL ? "rtl" : "ltr",
          ...(multiline ? { minHeight: 120, textAlignVertical: "top" as const } : null),
        }}
        {...input}
      />
      {error ? <Text raw style={{ color: t.color.danger, fontSize: t.font.sm }}>{error}</Text> : null}
    </View>
  );
}
