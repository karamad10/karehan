import { useState } from "react";
import { Pressable, View } from "react-native";
import { COUNTRY_BY_CODE } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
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
          gap: 10,
          borderWidth: 1.5,
          borderColor: error ? t.color.danger : t.color.line,
          borderRadius: t.radius.md,
          backgroundColor: t.color.surface2,
          paddingHorizontal: 15,
          minHeight: 50,
        }}
      >
        {country ? <Text raw style={{ fontSize: 20 }}>{country.flag}</Text> : null}
        <Text raw style={{ flex: 1, color: country ? t.color.ink : t.color.muted, fontSize: t.font.size.body, textAlign: isRTL ? "right" : "left" }}>
          {country ? (language === "ar" ? country.ar : country.en) : tr("Select country")}
        </Text>
        <Icon name="chevronDown" size={16} color={t.color.muted} />
      </Pressable>
      {error ? <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>{error}</Text> : null}

      <CountryPickerModal visible={open} onClose={() => setOpen(false)} onSelect={onChange} />
    </View>
  );
}
