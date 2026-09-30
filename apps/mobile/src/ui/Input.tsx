import { useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

type Props = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: TextInputProps["autoCapitalize"];
  keyboardType?: "default" | "email-address" | "number-pad" | "url";
  placeholder?: string;
  maxLength?: number;
  multiline?: boolean;
  // Native credential/email autofill (iOS Keychain + Android Autofill framework).
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  importantForAutofill?: TextInputProps["importantForAutofill"];
  passwordRules?: TextInputProps["passwordRules"];
  autoCorrect?: boolean;
  returnKeyType?: TextInputProps["returnKeyType"];
};

/** Width of the focus halo drawn around a focused field. */
const RING = 3;

export function Input({ label, error, multiline, secureTextEntry, ...input }: Props) {
  const t = useTheme();
  const i18n = useI18n();
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const translatedLabel = i18n.t(label);
  const hasPasswordToggle = Boolean(secureTextEntry);
  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
        {translatedLabel}
      </Text>
      {/* The focus ring is drawn as a halo *outside* the field rather than by
          thickening its border: a border that grows on focus reflows the text
          inside it by a pixel and a half on every tap. The wrapper keeps its
          size constant and only changes colour, so nothing moves. */}
      <View
        style={{
          padding: RING,
          margin: -RING,
          borderRadius: t.radius.md + RING,
          backgroundColor: focused && !error ? t.color.focusRing : "transparent",
        }}
      >
        <View
          style={{
            borderWidth: 1.5,
            borderColor: error ? t.color.danger : focused ? t.color.focus : t.color.fieldBorder,
            borderRadius: t.radius.md,
            backgroundColor: focused ? t.color.surface : t.color.surface2,
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            alignItems: multiline ? "flex-start" : "center",
            overflow: "hidden",
          }}
        >
        <TextInput
          accessibilityLabel={translatedLabel}
          placeholderTextColor={t.color.subtle}
          multiline={multiline}
          secureTextEntry={secureTextEntry && !passwordVisible}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            paddingVertical: 14,
            paddingHorizontal: 15,
            fontSize: t.font.size.body,
            fontFamily: t.font.family.ui,
            color: t.color.ink,
            // Alignment follows the locale, but we intentionally do NOT force
            // `writingDirection`: pinning the paragraph base direction made the
            // caret jump to the logical start when typing mixed AR/EN (audit
            // #13). Leaving it unset lets the field's base direction follow the
            // content (Unicode BiDi), which is correct for mixed text.
            textAlign: i18n.isRTL ? "right" : "left",
            ...(multiline ? { minHeight: 120, textAlignVertical: "top" as const } : null),
          }}
          {...input}
          placeholder={input.placeholder ? i18n.t(input.placeholder) : undefined}
        />
        {hasPasswordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={i18n.t(passwordVisible ? "Hide password" : "Show password")}
            accessibilityState={{ expanded: passwordVisible }}
            hitSlop={8}
            onPress={() => setPasswordVisible((visible) => !visible)}
            style={({ pressed }) => ({
              width: 48,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Icon name={passwordVisible ? "eyeSlash" : "eye"} size={t.icon.md} color={t.color.muted} />
          </Pressable>
        ) : null}
        </View>
      </View>
      {/* Validation messages are English keys from the shared zod schemas. */}
      {error ? <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>{i18n.t(error)}</Text> : null}
    </View>
  );
}
