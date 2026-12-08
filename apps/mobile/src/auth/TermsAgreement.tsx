import { View } from "react-native";
import { Checkbox, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { LINKS, openInApp } from "../lib/links";

/**
 * Agreeing to the Terms before an account exists (App Store guideline 1.2:
 * users agree to terms that make clear there is no tolerance for
 * objectionable content or abusive users).
 *
 * `checkbox` on Sign up, where the account is created; a plain notice on
 * Log in, where Apple or Google sign-in can also create one.
 */
export function TermsAgreement({
  checkbox,
  value = false,
  onValueChange,
  error,
}: {
  checkbox?: boolean;
  value?: boolean;
  onValueChange?: (v: boolean) => void;
  error?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const link = (
    <Text
      accessibilityRole="link"
      onPress={() => openInApp(LINKS.terms)}
      style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}
    >
      Read the Terms of Use
    </Text>
  );

  if (!checkbox) {
    return (
      <View style={{ gap: 2, alignItems: "center" }}>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, textAlign: "center" }}>
          By continuing, you agree to the Terms of Use. There is zero tolerance for objectionable content or abusive users.
        </Text>
        {link}
      </View>
    );
  }

  return (
    <View style={{ gap: 4 }}>
      <Checkbox
        label="I agree to the Terms of Use. There is zero tolerance for objectionable content or abusive users."
        value={value}
        onValueChange={(v) => onValueChange?.(v)}
      />
      <View style={{ alignItems: i18n.isRTL ? "flex-end" : "flex-start" }}>{link}</View>
      {error ? (
        <Text style={{ color: t.color.danger, fontSize: t.font.size.meta }}>
          Please agree to the Terms of Use to create an account.
        </Text>
      ) : null}
    </View>
  );
}
