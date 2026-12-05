import { useMemo } from "react";
import { View } from "react-native";
import { COUNTRIES } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { Input } from "./Input";
import { CountrySelect } from "./CountrySelect";

/**
 * City + country in one field, backed by the same free-text string every
 * caller already stores ("Dubai, United Arab Emirates"). The country half
 * uses the shared searchable CountryPickerModal (bug list #9/#13) instead of
 * a freeform text box; the city half stays a plain input since there is no
 * city dataset in the repo to back a picker.
 */
export function CityCountryField({
  cityLabel = "City (optional)",
  countryLabel = "Country",
  value,
  onChange,
}: {
  cityLabel?: string;
  countryLabel?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTheme();

  // Parse "City, Country" (or just "Country") out of the stored string.
  const parsed = useMemo(() => {
    const parts = value.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return { city: "", countryName: "" };
    if (parts.length === 1) {
      const match = COUNTRIES.find((c) => c.en.toLowerCase() === parts[0].toLowerCase());
      return match ? { city: "", countryName: match.en } : { city: parts[0], countryName: "" };
    }
    const countryName = parts[parts.length - 1];
    const city = parts.slice(0, -1).join(", ");
    return { city, countryName };
  }, [value]);

  // Short spellings people (and older data) use: "Dubai, UAE" must select the UAE.
  const ALIASES: Record<string, string> = { uae: "AE", "u.a.e": "AE", "u.a.e.": "AE", ksa: "SA", uk: "GB", usa: "US", "u.s.": "US" };
  const key = parsed.countryName.toLowerCase();
  const countryCode =
    COUNTRIES.find((c) => c.en.toLowerCase() === key)?.code ??
    (ALIASES[key] && COUNTRIES.some((c) => c.code === ALIASES[key]) ? ALIASES[key] : null);

  const commit = (nextCity: string, nextCountryName: string) => {
    onChange([nextCity.trim(), nextCountryName.trim()].filter(Boolean).join(", "));
  };

  return (
    <View style={{ gap: t.spacing.sm }}>
      <CountrySelect
        label={countryLabel}
        value={countryCode}
        onChange={(code) => {
          const country = COUNTRIES.find((c) => c.code === code);
          commit(parsed.city, country?.en ?? "");
        }}
      />
      <Input
        label={cityLabel}
        value={parsed.city}
        onChangeText={(v) => {
          commit(v, parsed.countryName);
        }}
        autoCapitalize="words"
      />
    </View>
  );
}
