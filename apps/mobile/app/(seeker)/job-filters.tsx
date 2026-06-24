import { useEffect, useState } from "react";
import { ScrollView, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { EMPLOYMENT_TYPES, LOCATION_MODES, type JobFilterInput } from "@talentsouq/shared";
import { Display, Text, Input, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useJobFilters } from "../../src/jobs/JobFiltersContext";
import { fetchCategories } from "../../src/jobs/categories";
import type { Tokens } from "../../src/theme/tokens";

// Local draft type that allows postedWithinDays to be stored as a string
// during editing, before being coerced to a number on Apply.
type LocalFilters = Omit<JobFilterInput, "postedWithinDays"> & {
  postedWithinDays?: string | number;
};

type PickerProps = {
  label: string;
  k: keyof LocalFilters;
  options: readonly string[];
  selected: string | number | undefined;
  onToggle: (key: keyof LocalFilters, val: string) => void;
  t: Tokens;
};

function FilterPicker({ label, k, options, selected, onToggle, t }: PickerProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {options.map((o) => {
          const on = selected === o;
          return (
            <Pressable key={o} onPress={() => onToggle(k, o)}>
              <View
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderRadius: t.radius.pill,
                  borderWidth: 1,
                  borderColor: on ? t.color.primary : t.color.line,
                  backgroundColor: on ? t.color.primaryTint : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: t.font.size.meta,
                    color: on ? t.color.primaryDeep : t.color.muted,
                  }}
                >
                  {o.replace("_", " ")}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function JobFiltersScreen() {
  const t = useTheme();
  const router = useRouter();
  const { filters, setFilters } = useJobFilters();
  const [local, setLocal] = useState<LocalFilters>(filters);
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    fetchCategories().then(setCategories);
  }, []);

  const handleToggle = (key: keyof LocalFilters, val: string) =>
    setLocal((p) => ({ ...p, [key]: (p[key] as string | number | undefined) === val ? undefined : val }));

  const handleApply = () => {
    // Coerce postedWithinDays from string → number before committing to context
    const out: JobFilterInput = {
      ...local,
      postedWithinDays: local.postedWithinDays ? Number(local.postedWithinDays) : undefined,
    };
    setFilters(out);
    router.back();
  };

  const handleClear = () => {
    setLocal({});
    setFilters({});
    router.back();
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
    >
      <Display style={{ fontSize: t.font.size.display }}>Filters</Display>
      <FilterPicker
        label="Category"
        k="category"
        options={categories}
        selected={local.category}
        onToggle={handleToggle}
        t={t}
      />
      <FilterPicker
        label="Employment type"
        k="employmentType"
        options={EMPLOYMENT_TYPES}
        selected={local.employmentType}
        onToggle={handleToggle}
        t={t}
      />
      <FilterPicker
        label="Location"
        k="locationMode"
        options={LOCATION_MODES}
        selected={local.locationMode}
        onToggle={handleToggle}
        t={t}
      />
      <Input
        label="Minimum salary"
        keyboardType="number-pad"
        value={local.salaryMin ? String(local.salaryMin) : ""}
        onChangeText={(x) => {
          const digits = x.replace(/\D/g, "").slice(0, 9);
          setLocal((p) => ({ ...p, salaryMin: digits ? parseInt(digits, 10) : undefined }));
        }}
      />
      <FilterPicker
        label="Posted within"
        k="postedWithinDays"
        options={["7", "30", "90"]}
        selected={local.postedWithinDays}
        onToggle={handleToggle}
        t={t}
      />
      <Button label="Apply filters" onPress={handleApply} />
      <Button label="Clear" variant="secondary" onPress={handleClear} />
    </ScrollView>
  );
}
