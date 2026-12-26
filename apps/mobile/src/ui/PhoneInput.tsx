import { useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { COUNTRIES, COUNTRY_BY_CODE } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { Flag } from "./Flag";
import { Icon } from "./Icon";
import { CountryPickerModal } from "./CountryPickerModal";

const DEFAULT_COUNTRY = "AE";

// Split a stored E.164 value into a country + national part (longest dial-prefix
// match). Falls back to the default country.
function splitE164(value: string): { code: string; national: string } {
  if (value && value.startsWith("+")) {
    const match = COUNTRIES.filter((c) => value.startsWith(c.dial)).sort((a, b) => b.dial.length - a.dial.length)[0];
    if (match) return { code: match.code, national: value.slice(match.dial.length) };
  }
  return { code: DEFAULT_COUNTRY, national: (value ?? "").replace(/\D/g, "") };
}

// Phone field with a country dial-code selector; stores E.164 (+971501234567).
// The number stays LTR even in the Arabic UI (audit #3).
export function PhoneInput({
  label,
  value,
  onChange,
  error,
  testID,
}: {
  label: string;
  value: string;
  onChange: (e164: string) => void;
  error?: string;
  /** For the end-to-end tests (Maestro `id:`). */
  testID?: string;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const initial = useMemo(() => splitE164(value ?? ""), [value]);
  const [code, setCode] = useState(initial.code);
  const [national, setNational] = useState(initial.national);
  const [pickerOpen, setPickerOpen] = useState(false);
  const country = COUNTRY_BY_CODE[code];

  const emit = (nextCode: string, nextNational: string) => {
    const digits = nextNational.replace(/\D/g, "");
    const dial = COUNTRY_BY_CODE[nextCode]?.dial ?? "";
    onChange(digits ? `${dial}${digits}` : "");
  };

  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
        {tr(label)}
      </Text>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setPickerOpen(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: t.spacing.sm,
            borderWidth: t.field.width,
            borderColor: t.field.border,
            borderRadius: t.radius.md,
            backgroundColor: t.field.bg,
            paddingHorizontal: t.spacing.ms,
            minHeight: 48,
          }}
        >
          <Flag emoji={country?.flag ?? "🏳️"} code={country?.code} size={t.font.size.lg} />
          <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>
            {country?.dial ?? ""}
          </Text>
          <Icon name="chevronDown" size={t.icon.sm} color={t.color.muted} />
        </Pressable>
        <TextInput
          testID={testID}
          value={national}
          onChangeText={(x) => {
            const digits = x.replace(/\D/g, "");
            setNational(digits);
            emit(code, digits);
          }}
          keyboardType="phone-pad"
          placeholder={tr("Phone number")}
          placeholderTextColor={t.color.subtle}
          style={{
            flex: 1,
            borderWidth: t.field.width,
            borderColor: error ? t.color.danger : t.field.border,
            borderRadius: t.radius.md,
            backgroundColor: t.field.bg,
            paddingHorizontal: t.spacing.md,
            minHeight: 48,
            fontSize: t.font.size.body,
            fontFamily: t.font.family.ui,
            color: t.color.ink,
            // Phone numbers read left-to-right even in RTL.
            textAlign: "left",
            writingDirection: "ltr",
          }}
        />
      </View>
      {error ? (
        <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {tr(error)}
        </Text>
      ) : null}

      <CountryPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        showDial
        onSelect={(c) => {
          setCode(c);
          emit(c, national);
        }}
      />
    </View>
  );
}
