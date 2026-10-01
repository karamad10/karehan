import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  EDUCATION_LEVELS,
  EDUCATION_LEVEL_LABELS,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_LEVELS,
  EXPERIENCE_LEVEL_LABELS,
  GENDERS,
  GENDER_LABELS,
  LOCATION_MODES,
  LOCATION_MODE_LABELS,
  SALARY_BRACKETS,
  humanizeEnum,
  salaryBracketById,
  type JobFilterInput,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, MultiSelectList, SingleSelectList, FilterSection, KeyboardFormScrollView, SearchSelectField } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useJobFilters } from "../../src/jobs/JobFiltersContext";
import { useJobFeedCount } from "../../src/jobs/useJobFeed";
import { fetchCategories } from "../../src/jobs/categories";
import { useDebouncedValue } from "../../src/lib/useDebouncedValue";
import { countryDisplayName, countryNameOptions } from "../../src/lib/countryOptions";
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
  const hasValue = (value: unknown) =>
    Array.isArray(value) ? value.length > 0 : value !== undefined && value !== "";
  const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
    values.map((v) => ({ value: v, label: i18n.t(labels[v]) }));

  const ANY = i18n.t("Any");
  const selectionSummary = (values: readonly string[] | undefined, labels?: Record<string, string>) => {
    if (!values?.length) return ANY;
    const first = i18n.t(labels?.[values[0]] ?? humanizeEnum(values[0]));
    return values.length === 1 ? first : `${first} +${values.length - 1}`;
  };

  const apply = () => {
    // Drop empty strings so the "Filters (n)" badge on the jobs screen only
    // counts real selections.
    const cleaned = Object.fromEntries(
      Object.entries(local).filter(([, value]) => hasValue(value)),
    ) as JobFilterInput;
    // A stale value from before an admin disabled the feature must not keep
    // silently narrowing results.
    if (!genderPreferenceEnabled) delete cleaned.genderPreferences;
    setFilters(cleaned);
    router.back();
  };
  const reset = () => {
    setLocal({});
    setFilters({});
    setOpen(null);
  };

  const locationSummary =
    [
      local.locationModes?.length ? selectionSummary(local.locationModes, LOCATION_MODE_LABELS) : null,
      countryDisplayName(local.country, i18n.language),
      local.city,
    ]
      .filter(Boolean)
      .join(" · ") || ANY;
  const salarySummary = local.salaryBracket
    ? i18n.t(salaryBracketById(local.salaryBracket)?.label ?? "Any")
    : local.salaryMin
      ? `≥ ${local.salaryMin.toLocaleString()}`
      : ANY;

  const hasAny = Object.values(local).some(hasValue);

  return (
    <View style={{ flex: 1, backgroundColor: t.color.paper }}>
      <KeyboardFormScrollView
        contentContainerStyle={{ paddingHorizontal: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}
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
            <Pressable accessibilityRole="button" hitSlop={t.spacing.ms} onPress={reset}>
              <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                Reset
              </Text>
            </Pressable>
          ) : null}
        </View>

        <FilterSection label={i18n.t("Category")} value={selectionSummary(local.categories)} active={!!local.categories?.length} expanded={open === "category"} onToggle={() => toggle("category")}>
          <MultiSelectList
            options={categories.map((category) => ({ value: category, label: i18n.t(category) }))}
            selected={local.categories ?? []}
            onChange={(values) => set("categories", values)}
          />
        </FilterSection>

        <FilterSection label={i18n.t("Employment type")} value={selectionSummary(local.employmentTypes, EMPLOYMENT_TYPE_LABELS)} active={!!local.employmentTypes?.length} expanded={open === "type"} onToggle={() => toggle("type")}>
          <MultiSelectList
            options={EMPLOYMENT_TYPES.map((value) => ({
              value,
              label: i18n.t(EMPLOYMENT_TYPE_LABELS[value]),
              description: i18n.t({
                full_time: "Standard full-time employment",
                part_time: "Reduced weekly working hours",
                contract: "Fixed-term or project contract",
                freelance: "Independent and flexible work",
              }[value]),
            }))}
            selected={local.employmentTypes ?? []}
            onChange={(values) => set("employmentTypes", values)}
          />
        </FilterSection>

        <FilterSection label={i18n.t("Location")} value={locationSummary} active={!!(local.locationModes?.length || local.country || local.city)} expanded={open === "location"} onToggle={() => toggle("location")}>
          <MultiSelectList
            label={i18n.t("Work mode · select all that apply")}
            options={LOCATION_MODES.map((value) => ({
              value,
              label: i18n.t(LOCATION_MODE_LABELS[value]),
              description: i18n.t({
                remote: "Work away from the employer's office",
                hybrid: "A mix of remote and office work",
                on_site: "Work at the employer's location",
              }[value]),
            }))}
            selected={local.locationModes ?? []}
            onChange={(values) => set("locationModes", values)}
          />
          <SearchSelectField label="Country" value={local.country} options={countryNameOptions(i18n.language)} onChange={(x) => set("country", x)} searchPlaceholder="Search country" />
          <Input label="City" value={local.city ?? ""} onChangeText={(x) => set("city", x)} />
        </FilterSection>

        <FilterSection label={i18n.t("Salary")} value={salarySummary} active={!!(local.salaryBracket || local.salaryMin)} expanded={open === "salary"} onToggle={() => toggle("salary")}>
          {/* Bracket and custom minimum are alternatives — picking one clears the other
              so the query never ANDs two conflicting salary constraints. */}
          <SingleSelectList
            label={i18n.t("Choose one salary range")}
            options={SALARY_BRACKETS.map((b) => ({ value: b.id, label: i18n.t(b.label) }))}
            selected={local.salaryBracket}
            onSelect={(value) => setLocal((p) => ({
              ...p,
              salaryBracket: value,
              salaryMin: value ? undefined : p.salaryMin,
            }))}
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

        <FilterSection label={i18n.t("Experience level")} value={selectionSummary(local.experienceLevels, EXPERIENCE_LEVEL_LABELS)} active={!!local.experienceLevels?.length} expanded={open === "exp"} onToggle={() => toggle("exp")}>
          <MultiSelectList
            options={opts(EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS)}
            selected={local.experienceLevels ?? []}
            onChange={(values) => set("experienceLevels", values as typeof local.experienceLevels)}
          />
        </FilterSection>

        <FilterSection label={i18n.t("Education level")} value={selectionSummary(local.educationLevels, EDUCATION_LEVEL_LABELS)} active={!!local.educationLevels?.length} expanded={open === "edu"} onToggle={() => toggle("edu")}>
          <MultiSelectList
            options={opts(EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS)}
            selected={local.educationLevels ?? []}
            onChange={(values) => set("educationLevels", values as typeof local.educationLevels)}
          />
        </FilterSection>

        {genderPreferenceEnabled ? (
          <FilterSection label={i18n.t("Gender preference")} value={selectionSummary(local.genderPreferences, GENDER_LABELS)} active={!!local.genderPreferences?.length} expanded={open === "gender"} onToggle={() => toggle("gender")}>
            <MultiSelectList
              options={opts(GENDERS, GENDER_LABELS)}
              selected={local.genderPreferences ?? []}
              onChange={(values) => set("genderPreferences", values as typeof local.genderPreferences)}
            />
          </FilterSection>
        ) : null}

        <FilterSection label={i18n.t("Nationality")} value={countryDisplayName(local.nationality, i18n.language) || ANY} active={!!local.nationality} expanded={open === "nat"} onToggle={() => toggle("nat")}>
          <SearchSelectField label="Nationality" value={local.nationality} options={countryNameOptions(i18n.language)} onChange={(x) => set("nationality", x)} searchPlaceholder="Search country" />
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
          <SingleSelectList
            label={i18n.t("Choose one time range")}
            options={["7", "30", "90"].map((d) => ({ value: d, label: i18n.t("{n} days", { n: d }) }))}
            selected={local.postedWithinDays ? String(local.postedWithinDays) : undefined}
            onSelect={(value) => set("postedWithinDays", value ? Number(value) : undefined)}
          />
        </FilterSection>
      </KeyboardFormScrollView>

      <View style={{ padding: t.spacing.md, borderTopWidth: 1, borderTopColor: t.color.line, backgroundColor: t.color.paper }}>
        <Button
          label={count.data != null ? i18n.t("Show {n} jobs", { n: count.data }) : i18n.t("Show results")}
          onPress={apply}
        />
      </View>
    </View>
  );
}
