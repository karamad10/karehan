import { useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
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
  spellCheck?: boolean;
  returnKeyType?: TextInputProps["returnKeyType"];
  /** A glyph inside the field, before the text ("search" for a search box). */
  icon?: IconName;
  /** Stable handle for end-to-end tests (Maestro); the label can be translated. */
  testID?: string;
};

/** Width of the focus halo drawn around a focused field. */
const RING = 3;

export function Input({ label, error, multiline, secureTextEntry, icon, ...input }: Props) {
  const t = useTheme();
  const i18n = useI18n();
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const translatedLabel = i18n.t(label);
  const hasPasswordToggle = Boolean(secureTextEntry);
  // Keyboard suggestions, autocorrect and spell check on for ordinary text, and
  // said explicitly rather than left to platform defaults: testers filling in a
  // CV by hand got no suggestions at all. Off for addresses, codes, numbers
  // and passwords, where a "correction" breaks the value.
  const literal =
    secureTextEntry ||
    input.keyboardType === "email-address" ||
    input.keyboardType === "url" ||
    input.keyboardType === "number-pad" ||
    input.autoCapitalize === "none" ||
    input.autoCapitalize === "characters";
  const typing = {
    autoCorrect: input.autoCorrect ?? !literal,
    spellCheck: input.spellCheck ?? !literal,
    autoCapitalize: input.autoCapitalize ?? (literal ? "none" : "sentences"),
  } as const;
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
            borderWidth: t.field.width,
            borderColor: error ? t.color.danger : focused ? t.color.focus : t.field.border,
            borderRadius: t.radius.md,
            backgroundColor: focused ? t.field.focusBg : t.field.bg,
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            alignItems: multiline ? "flex-start" : "center",
            overflow: "hidden",
          }}
        >
        {icon ? (
          <View style={{ paddingStart: 14, paddingTop: multiline ? 14 : 0 }}>
            <Icon name={icon} size={t.icon.sm} color={t.color.muted} />
          </View>
        ) : null}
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
            ...(icon ? { paddingStart: 10 } : null),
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
          {...typing}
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
