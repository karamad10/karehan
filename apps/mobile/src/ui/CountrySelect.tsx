import { useState } from "react";
import { Pressable, View } from "react-native";
import { COUNTRY_BY_CODE } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { Flag } from "./Flag";
import { ChoiceRow } from "./ChoiceRow";
import { Icon } from "./Icon";
import { CountryPickerModal } from "./CountryPickerModal";

// Searchable country select storing an ISO alpha-2 code and displaying the
// localized name (audit #1).
export function CountrySelect({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value?: string | null;
  onChange: (code: string) => void;
  error?: string;
}) {
  const t = useTheme();
  const { language, isRTL, t: tr } = useI18n();
  const [open, setOpen] = useState(false);
  const country = value ? COUNTRY_BY_CODE[value] : undefined;

  if (t.design === "refresh") {
    return (
      <>
        <ChoiceRow
          label={label}
          value={country ? (language === "ar" ? country.ar : country.en) : null}
          placeholder="Select country"
          leading={country ? <Flag emoji={country.flag} code={country.code} size={t.font.size.body} /> : null}
          onPress={() => setOpen(true)}
          error={error}
        />
        <CountryPickerModal visible={open} onClose={() => setOpen(false)} onSelect={onChange} />
      </>
    );
  }

  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
        {tr(label)}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={{
          flexDirection: isRTL ? "row-reverse" : "row",
          alignItems: "center",
          gap: t.spacing.ms,
          borderWidth: t.field.width,
          // `line` is a 1.20:1 hairline and is illegal as a control boundary.
          borderColor: error ? t.color.danger : t.field.border,
          borderRadius: t.radius.md,
          backgroundColor: t.field.bg,
          paddingHorizontal: t.spacing.md,
          minHeight: 48,
        }}
      >
        {country ? <Flag emoji={country.flag} code={country.code} size={t.font.size.lg} /> : null}
        <Text
          raw
          numberOfLines={1}
          style={{
            flex: 1,
            color: country ? t.color.ink : t.color.subtle,
            fontSize: t.font.size.body,
            lineHeight: t.font.line.body,
            textAlign: isRTL ? "right" : "left",
          }}
        >
          {country ? (language === "ar" ? country.ar : country.en) : tr("Select country")}
        </Text>
        <Icon name="chevronDown" size={t.icon.sm} color={t.color.muted} />
      </Pressable>
      {error ? (
        <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {tr(error)}
        </Text>
      ) : null}

      <CountryPickerModal visible={open} onClose={() => setOpen(false)} onSelect={onChange} />
    </View>
  );
}
