import { useEffect, useState } from "react";
import { Pressable, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import {
  EDUCATION_LEVELS,
  EDUCATION_LEVEL_LABELS,
  GENDERS,
  GENDER_LABELS,
  LANGUAGE_LEVELS,
  LANGUAGE_LEVEL_LABELS,
  NOTICE_PERIODS,
  NOTICE_PERIOD_LABELS,
  VISA_STATUSES,
  VISA_STATUS_LABELS,
  type CandidateFilterInput,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, PillPicker, FilterSection, KeyboardFormScrollView, CityCountryField, SearchSelectField } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useCandidateFilters } from "../../src/invites/CandidateFiltersContext";
import { useSeekerDirectoryCount } from "../../src/invites/useSeekerDirectory";
import { fetchCategories } from "../../src/jobs/categories";
import { fetchLanguages } from "../../src/profile/seekerAttributes";
import { useDebouncedValue } from "../../src/lib/useDebouncedValue";
import { countryDisplayName, countryNameOptions } from "../../src/lib/countryOptions";

const CURRENCIES = ["AED", "SAR", "QAR", "KWD", "BHD", "OMR", "USD"] as const;
const LAST_ACTIVE_DAYS = ["7", "30", "90"] as const;

const num = (x: string): number | undefined => {
  const d = x.replace(/\D/g, "").slice(0, 9);
  return d ? parseInt(d, 10) : undefined;
};

const range = (min?: number, max?: number, any = "Any"): string => {
  if (min != null && max != null) return `${min} – ${max}`;
  if (min != null) return `≥ ${min}`;
  if (max != null) return `≤ ${max}`;
  return any;
};

export default function CandidateFiltersScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { filters, setFilters } = useCandidateFilters();
  const [local, setLocal] = useState<CandidateFilterInput>(filters);
  const [open, setOpen] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [languages, setLanguages] = useState<{ id: string; name: string }[]>([]);
  const count = useSeekerDirectoryCount(useDebouncedValue(local));

  useEffect(() => {
    fetchCategories().then(setCategories);
    fetchLanguages().then(setLanguages);
  }, []);

  const set = <K extends keyof CandidateFilterInput>(k: K, v: CandidateFilterInput[K]) =>
    setLocal((p) => ({ ...p, [k]: v }));
  const toggle = (key: string) => setOpen((p) => (p === key ? null : key));
  const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
    values.map((v) => ({ value: v, label: i18n.t(labels[v]) }));

  const ANY = i18n.t("Any");
  const label = <T extends string>(v: T | undefined, labels: Record<T, string>) =>
    v ? i18n.t(labels[v]) : ANY;

  const apply = () => {
    const cleaned = Object.fromEntries(
      Object.entries(local).filter(([, v]) => v !== undefined && v !== ""),
    ) as CandidateFilterInput;
    // Preserve the current sort (chosen on the results screen); only filters change here.
    setFilters({ ...cleaned, sort: filters.sort });
    router.back();
  };
  const reset = () => {
    setLocal({});
    setFilters({ sort: filters.sort });
    setOpen(null);
  };

  const { sort: _sort, ...rest } = local;
  void _sort;
  const hasAny = Object.values(rest).some((v) => v !== undefined && v !== "" && v !== false);

  const locationSummary =
    [local.location, local.willingToRelocate ? i18n.t("Relocates") : null].filter(Boolean).join(" · ") || ANY;
  const licenseSummary = local.hasDrivingLicense
    ? [i18n.t("Yes"), local.drivingLicenseType].filter(Boolean).join(" · ")
    : ANY;
  const languageSummary =
    [local.language ? i18n.t(local.language) : null, local.languageLevel ? i18n.t(LANGUAGE_LEVEL_LABELS[local.languageLevel]) : null]
      .filter(Boolean)
      .join(" · ") || ANY;
  const salarySummary =
    local.salaryMin != null || local.salaryMax != null
      ? `${range(local.salaryMin, local.salaryMax)}${local.currency ? ` ${local.currency}` : ""}`
      : local.currency ?? ANY;
  const educationSummary =
    [
      local.educationLevel ? i18n.t(EDUCATION_LEVEL_LABELS[local.educationLevel]) : null,
      local.fieldOfStudy,
    ]
      .filter(Boolean)
      .join(" · ") || ANY;
  const countryOptions = countryNameOptions(i18n.language);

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
          <Display style={{ fontSize: t.font.size.display }}>Candidate filters</Display>
          {hasAny ? (
            <Pressable accessibilityRole="button" hitSlop={t.spacing.ms} onPress={reset}>
              <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                Reset
              </Text>
            </Pressable>
          ) : null}
        </View>

        <FilterSection label={i18n.t("Location")} value={locationSummary} active={!!(local.location || local.willingToRelocate)} expanded={open === "location"} onToggle={() => toggle("location")}>
          <CityCountryField value={local.location ?? ""} onChange={(x) => set("location", x || undefined)} />
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>{i18n.t("Willing to relocate")}</Text>
            <Switch value={!!local.willingToRelocate} onValueChange={(v) => set("willingToRelocate", v || undefined)} />
          </View>
        </FilterSection>

        <FilterSection label={i18n.t("Nationality")} value={countryDisplayName(local.nationality, i18n.language) || ANY} active={!!local.nationality} expanded={open === "nat"} onToggle={() => toggle("nat")}>
          <SearchSelectField label="Nationality" value={local.nationality} options={countryOptions} onChange={(x) => set("nationality", x)} searchPlaceholder="Search country" />
        </FilterSection>

        <FilterSection label={i18n.t("Gender")} value={label(local.gender, GENDER_LABELS)} active={!!local.gender} expanded={open === "gender"} onToggle={() => toggle("gender")}>
          <PillPicker options={opts(GENDERS, GENDER_LABELS)} selected={local.gender} onSelect={(v) => set("gender", v as never)} />
        </FilterSection>

        <FilterSection label={i18n.t("Age")} value={range(local.ageMin, local.ageMax, ANY)} active={local.ageMin != null || local.ageMax != null} expanded={open === "age"} onToggle={() => toggle("age")}>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Input label={i18n.t("Min")} keyboardType="number-pad" value={local.ageMin != null ? String(local.ageMin) : ""} onChangeText={(x) => set("ageMin", num(x))} />
            </View>
            <View style={{ flex: 1 }}>
              <Input label={i18n.t("Max")} keyboardType="number-pad" value={local.ageMax != null ? String(local.ageMax) : ""} onChangeText={(x) => set("ageMax", num(x))} />
            </View>
          </View>
        </FilterSection>

        <FilterSection label={i18n.t("Years of experience")} value={range(local.experienceMin, local.experienceMax, ANY)} active={local.experienceMin != null || local.experienceMax != null} expanded={open === "exp"} onToggle={() => toggle("exp")}>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Input label={i18n.t("Min")} keyboardType="number-pad" value={local.experienceMin != null ? String(local.experienceMin) : ""} onChangeText={(x) => set("experienceMin", num(x))} />
            </View>
            <View style={{ flex: 1 }}>
              <Input label={i18n.t("Max")} keyboardType="number-pad" value={local.experienceMax != null ? String(local.experienceMax) : ""} onChangeText={(x) => set("experienceMax", num(x))} />
            </View>
          </View>
        </FilterSection>

        <FilterSection label={i18n.t("Industry / category")} value={local.category ? i18n.t(local.category) : ANY} active={!!local.category} expanded={open === "cat"} onToggle={() => toggle("cat")}>
          <SearchSelectField label="Industry / category" value={local.category} options={categories.map((c) => ({ value: c, label: i18n.t(c) }))} onChange={(v) => set("category", v)} searchPlaceholder="Search industries" />
        </FilterSection>

        <FilterSection label={i18n.t("Education")} value={educationSummary} active={!!(local.educationLevel || local.fieldOfStudy)} expanded={open === "edu"} onToggle={() => toggle("edu")}>
          <PillPicker label={i18n.t("Education level")} options={opts(EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS)} selected={local.educationLevel} onSelect={(v) => set("educationLevel", v as never)} />
          <Input label="Field of study" value={local.fieldOfStudy ?? ""} onChangeText={(x) => set("fieldOfStudy", x)} />
        </FilterSection>

        <FilterSection label={i18n.t("Certifications / licenses")} value={local.certification || ANY} active={!!local.certification} expanded={open === "cert"} onToggle={() => toggle("cert")}>
          <Input label="Certification / license" value={local.certification ?? ""} onChangeText={(x) => set("certification", x)} />
        </FilterSection>

        <FilterSection label={i18n.t("Desired salary")} value={salarySummary} active={local.salaryMin != null || local.salaryMax != null || !!local.currency} expanded={open === "salary"} onToggle={() => toggle("salary")}>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Input label={i18n.t("Min")} keyboardType="number-pad" value={local.salaryMin != null ? String(local.salaryMin) : ""} onChangeText={(x) => set("salaryMin", num(x))} />
            </View>
            <View style={{ flex: 1 }}>
              <Input label={i18n.t("Max")} keyboardType="number-pad" value={local.salaryMax != null ? String(local.salaryMax) : ""} onChangeText={(x) => set("salaryMax", num(x))} />
            </View>
          </View>
          <PillPicker label={i18n.t("Currency")} options={CURRENCIES.map((c) => ({ value: c, label: c }))} selected={local.currency} onSelect={(v) => set("currency", v)} />
        </FilterSection>

        <FilterSection label={i18n.t("Visa / residency")} value={label(local.visaStatus, VISA_STATUS_LABELS)} active={!!local.visaStatus} expanded={open === "visa"} onToggle={() => toggle("visa")}>
          <PillPicker options={opts(VISA_STATUSES, VISA_STATUS_LABELS)} selected={local.visaStatus} onSelect={(v) => set("visaStatus", v as never)} />
        </FilterSection>

        <FilterSection label={i18n.t("Notice period")} value={label(local.noticePeriod, NOTICE_PERIOD_LABELS)} active={!!local.noticePeriod} expanded={open === "notice"} onToggle={() => toggle("notice")}>
          <PillPicker options={opts(NOTICE_PERIODS, NOTICE_PERIOD_LABELS)} selected={local.noticePeriod} onSelect={(v) => set("noticePeriod", v as never)} />
        </FilterSection>

        <FilterSection label={i18n.t("Driving license")} value={licenseSummary} active={!!local.hasDrivingLicense} expanded={open === "license"} onToggle={() => toggle("license")}>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>{i18n.t("Has driving license")}</Text>
            <Switch value={!!local.hasDrivingLicense} onValueChange={(v) => set("hasDrivingLicense", v || undefined)} />
          </View>
          {local.hasDrivingLicense ? (
            <Input label="License type" value={local.drivingLicenseType ?? ""} onChangeText={(x) => set("drivingLicenseType", x)} />
          ) : null}
        </FilterSection>

        <FilterSection label={i18n.t("Language")} value={languageSummary} active={!!(local.language || local.languageLevel)} expanded={open === "lang"} onToggle={() => toggle("lang")}>
          <PillPicker options={languages.map((l) => ({ value: l.name, label: i18n.t(l.name) }))} selected={local.language} onSelect={(v) => set("language", v)} />
          <PillPicker label={i18n.t("Proficiency")} options={opts(LANGUAGE_LEVELS, LANGUAGE_LEVEL_LABELS)} selected={local.languageLevel} onSelect={(v) => set("languageLevel", v as never)} />
        </FilterSection>

        <FilterSection
          label={i18n.t("Last active")}
          value={local.lastActiveWithinDays ? i18n.t("{n} days", { n: local.lastActiveWithinDays }) : ANY}
          active={!!local.lastActiveWithinDays}
          expanded={open === "active"}
          onToggle={() => toggle("active")}
        >
          <PillPicker
            options={LAST_ACTIVE_DAYS.map((d) => ({ value: d, label: i18n.t("{n} days", { n: d }) }))}
            selected={local.lastActiveWithinDays ? String(local.lastActiveWithinDays) : undefined}
            onSelect={(v) => set("lastActiveWithinDays", v ? Number(v) : undefined)}
          />
        </FilterSection>
      </KeyboardFormScrollView>

      <View style={{ padding: t.spacing.md, borderTopWidth: 1, borderTopColor: t.color.line, backgroundColor: t.color.paper }}>
        <Button
          label={count.data != null ? i18n.t("Show {n} candidates", { n: count.data }) : i18n.t("Show results")}
          onPress={apply}
        />
      </View>
    </View>
  );
}
