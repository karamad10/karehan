import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  EDUCATION_LEVELS,
  EDUCATION_LEVEL_LABELS,
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  EXPERIENCE_LEVEL_LABELS,
  GENDERS,
  GENDER_LABELS,
  LOCATION_MODES,
  SALARY_BRACKETS,
  salaryBracketById,
  type JobFilterInput,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, PillPicker, FilterSection } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useJobFilters } from "../../src/jobs/JobFiltersContext";
import { useJobFeedCount } from "../../src/jobs/useJobFeed";
import { fetchCategories } from "../../src/jobs/categories";
import { useDebouncedValue } from "../../src/lib/useDebouncedValue";
import { useGenderPreferenceEnabled } from "../../src/lib/useAppSettings";

export default function JobFiltersScreen() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { filters, setFilters } = useJobFilters();
  const [local, setLocal] = useState<JobFilterInput>(filters);
  const [open, setOpen] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const count = useJobFeedCount(useDebouncedValue(local));
  const genderPreferenceEnabled = useGenderPreferenceEnabled();

  useEffect(() => {
    fetchCategories().then(setCategories);
  }, []);

  const set = <K extends keyof JobFilterInput>(k: K, v: JobFilterInput[K]) =>
    setLocal((p) => ({ ...p, [k]: v }));
  const toggle = (key: string) => setOpen((p) => (p === key ? null : key));
  const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
    values.map((v) => ({ value: v, label: i18n.t(labels[v]) }));

  const ANY = i18n.t("Any");
  const label = <T extends string>(v: T | undefined, labels: Record<T, string>) =>
    v ? i18n.t(labels[v]) : ANY;

  const apply = () => {
    // Drop empty strings so the "Filters (n)" badge on the jobs screen only
    // counts real selections.
    const cleaned = Object.fromEntries(
      Object.entries(local).filter(([, v]) => v !== undefined && v !== ""),
    ) as JobFilterInput;
    // A stale value from before an admin disabled the feature must not keep
    // silently narrowing results.
    if (!genderPreferenceEnabled) delete cleaned.genderPreference;
    setFilters(cleaned);
    router.back();
  };
  const reset = () => {
    setLocal({});
    setFilters({});
    setOpen(null);
  };

  const locationSummary =
    [local.locationMode ? local.locationMode.replace("_", " ") : null, local.country, local.city]
      .filter(Boolean)
      .join(" · ") || ANY;
  const salarySummary = local.salaryBracket
    ? salaryBracketById(local.salaryBracket)?.label ?? ANY
    : local.salaryMin
      ? `≥ ${local.salaryMin.toLocaleString()}`
      : ANY;

  const hasAny = Object.values(local).some((v) => v !== undefined && v !== "");

  return (
    <View style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: t.spacing.md, paddingBottom: t.spacing.lg }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingVertical: t.spacing.md,
          }}
        >
          <Display style={{ fontSize: t.font.size.display }}>Filters</Display>
          {hasAny ? (
            <Pressable accessibilityRole="button" onPress={reset}>
              <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                Reset
              </Text>
            </Pressable>
          ) : null}
        </View>

        <FilterSection label={i18n.t("Category")} value={local.category ?? ANY} active={!!local.category} expanded={open === "category"} onToggle={() => toggle("category")}>
          <PillPicker options={categories.map((c) => ({ value: c, label: c }))} selected={local.category} onSelect={(v) => set("category", v)} />
        </FilterSection>

        <FilterSection label={i18n.t("Employment type")} value={local.employmentType ? local.employmentType.replace("_", " ") : ANY} active={!!local.employmentType} expanded={open === "type"} onToggle={() => toggle("type")}>
          <PillPicker options={EMPLOYMENT_TYPES.map((v) => ({ value: v, label: v.replace("_", " ") }))} selected={local.employmentType} onSelect={(v) => set("employmentType", v)} />
        </FilterSection>

        <FilterSection label={i18n.t("Location")} value={locationSummary} active={!!(local.locationMode || local.country || local.city)} expanded={open === "location"} onToggle={() => toggle("location")}>
          <PillPicker label={i18n.t("Work mode")} options={LOCATION_MODES.map((v) => ({ value: v, label: v.replace("_", " ") }))} selected={local.locationMode} onSelect={(v) => set("locationMode", v)} />
          <Input label="Country" value={local.country ?? ""} onChangeText={(x) => set("country", x)} />
          <Input label="City" value={local.city ?? ""} onChangeText={(x) => set("city", x)} />
        </FilterSection>

        <FilterSection label={i18n.t("Salary")} value={salarySummary} active={!!(local.salaryBracket || local.salaryMin)} expanded={open === "salary"} onToggle={() => toggle("salary")}>
          {/* Bracket and custom minimum are alternatives — picking one clears the other
              so the query never ANDs two conflicting salary constraints. */}
          <PillPicker
            options={SALARY_BRACKETS.map((b) => ({ value: b.id, label: b.label }))}
            selected={local.salaryBracket}
            onSelect={(v) => setLocal((p) => ({ ...p, salaryBracket: v, salaryMin: v ? undefined : p.salaryMin }))}
          />
          <Input
            label="Or minimum salary"
            keyboardType="number-pad"
            value={local.salaryMin ? String(local.salaryMin) : ""}
            onChangeText={(x) => {
              const digits = x.replace(/\D/g, "").slice(0, 9);
              setLocal((p) => ({
                ...p,
                salaryMin: digits ? parseInt(digits, 10) : undefined,
                salaryBracket: digits ? undefined : p.salaryBracket,
              }));
            }}
          />
        </FilterSection>

        <FilterSection label={i18n.t("Experience level")} value={label(local.experienceLevel, EXPERIENCE_LEVEL_LABELS)} active={!!local.experienceLevel} expanded={open === "exp"} onToggle={() => toggle("exp")}>
          <PillPicker options={opts(EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS)} selected={local.experienceLevel} onSelect={(v) => set("experienceLevel", v as never)} />
        </FilterSection>

        <FilterSection label={i18n.t("Education level")} value={label(local.educationLevel, EDUCATION_LEVEL_LABELS)} active={!!local.educationLevel} expanded={open === "edu"} onToggle={() => toggle("edu")}>
          <PillPicker options={opts(EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS)} selected={local.educationLevel} onSelect={(v) => set("educationLevel", v as never)} />
        </FilterSection>

        {genderPreferenceEnabled ? (
          <FilterSection label={i18n.t("Gender preference")} value={label(local.genderPreference, GENDER_LABELS)} active={!!local.genderPreference} expanded={open === "gender"} onToggle={() => toggle("gender")}>
            <PillPicker options={opts(GENDERS, GENDER_LABELS)} selected={local.genderPreference} onSelect={(v) => set("genderPreference", v as never)} />
          </FilterSection>
        ) : null}

        <FilterSection label={i18n.t("Nationality")} value={local.nationality || ANY} active={!!local.nationality} expanded={open === "nat"} onToggle={() => toggle("nat")}>
          <Input label="Nationality" value={local.nationality ?? ""} onChangeText={(x) => set("nationality", x)} />
        </FilterSection>

        <FilterSection label={i18n.t("Designation")} value={local.designation || ANY} active={!!local.designation} expanded={open === "desig"} onToggle={() => toggle("desig")}>
          <Input label="Designation" value={local.designation ?? ""} onChangeText={(x) => set("designation", x)} />
        </FilterSection>

        <FilterSection
          label={i18n.t("Posted within")}
          value={local.postedWithinDays ? i18n.t("{n} days", { n: local.postedWithinDays }) : ANY}
          active={!!local.postedWithinDays}
          expanded={open === "posted"}
          onToggle={() => toggle("posted")}
        >
          <PillPicker
            options={["7", "30", "90"].map((d) => ({ value: d, label: i18n.t("{n} days", { n: d }) }))}
            selected={local.postedWithinDays ? String(local.postedWithinDays) : undefined}
            onSelect={(v) => set("postedWithinDays", v ? Number(v) : undefined)}
          />
        </FilterSection>
      </ScrollView>

      <View style={{ padding: t.spacing.md, borderTopWidth: 1, borderTopColor: t.color.line, backgroundColor: t.color.paper }}>
        <Button
          label={count.data != null ? i18n.t("Show {n} jobs", { n: count.data }) : i18n.t("Show results")}
          onPress={apply}
        />
      </View>
    </View>
  );
}
