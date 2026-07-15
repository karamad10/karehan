import { useEffect, useState } from "react";
import { ScrollView, Switch, View } from "react-native";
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
import { Display, Text, Input, Button, PillPicker } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useCandidateFilters } from "../../src/invites/CandidateFiltersContext";
import { fetchCategories } from "../../src/jobs/categories";
import { fetchLanguages } from "../../src/profile/seekerAttributes";

const CURRENCIES = ["AED", "SAR", "QAR", "KWD", "BHD", "OMR", "USD"] as const;
const LAST_ACTIVE_DAYS = ["7", "30", "90"] as const;

const num = (x: string): number | undefined => {
  const d = x.replace(/\D/g, "").slice(0, 9);
  return d ? parseInt(d, 10) : undefined;
};

type RowShared = {
  local: CandidateFilterInput;
  set: <K extends keyof CandidateFilterInput>(k: K, v: CandidateFilterInput[K]) => void;
};

function NumberRow({
  label,
  minKey,
  maxKey,
  local,
  set,
}: RowShared & { label: string; minKey: keyof CandidateFilterInput; maxKey: keyof CandidateFilterInput }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{label}</Text>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Input
            label={i18n.t("Min")}
            keyboardType="number-pad"
            value={local[minKey] != null ? String(local[minKey]) : ""}
            onChangeText={(x) => set(minKey, num(x) as never)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Input
            label={i18n.t("Max")}
            keyboardType="number-pad"
            value={local[maxKey] != null ? String(local[maxKey]) : ""}
            onChangeText={(x) => set(maxKey, num(x) as never)}
          />
        </View>
      </View>
    </View>
  );
}

function SwitchRow({ label, k, local, set }: RowShared & { label: string; k: keyof CandidateFilterInput }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
      <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>{label}</Text>
      <Switch value={!!local[k]} onValueChange={(v) => set(k, (v || undefined) as never)} />
    </View>
  );
}

export default function CandidateFiltersScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { filters, setFilters } = useCandidateFilters();
  const [local, setLocal] = useState<CandidateFilterInput>(filters);
  const [categories, setCategories] = useState<string[]>([]);
  const [languages, setLanguages] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    fetchCategories().then(setCategories);
    fetchLanguages().then(setLanguages);
  }, []);

  const set = <K extends keyof CandidateFilterInput>(k: K, v: CandidateFilterInput[K]) =>
    setLocal((p) => ({ ...p, [k]: v }));

  const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
    values.map((v) => ({ value: v, label: i18n.t(labels[v]) }));

  const apply = () => {
    // Preserve the current sort (chosen on the results screen); only filters change here.
    setFilters({ ...local, sort: filters.sort });
    router.back();
  };
  const clear = () => {
    setLocal({});
    setFilters({ sort: filters.sort });
    router.back();
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
      keyboardShouldPersistTaps="handled"
    >
      <Display style={{ fontSize: t.font.size.display }}>Candidate filters</Display>

      <Input label="Location" value={local.location ?? ""} onChangeText={(x) => set("location", x)} />
      <SwitchRow label={i18n.t("Willing to relocate")} k="willingToRelocate" local={local} set={set} />
      <Input label="Nationality" value={local.nationality ?? ""} onChangeText={(x) => set("nationality", x)} />
      <PillPicker label={i18n.t("Gender")} options={opts(GENDERS, GENDER_LABELS)} selected={local.gender} onSelect={(v) => set("gender", v as never)} />

      <NumberRow label={i18n.t("Age range")} minKey="ageMin" maxKey="ageMax" local={local} set={set} />
      <NumberRow label={i18n.t("Years of experience")} minKey="experienceMin" maxKey="experienceMax" local={local} set={set} />

      <PillPicker label={i18n.t("Industry / category")} options={categories.map((c) => ({ value: c, label: c }))} selected={local.category} onSelect={(v) => set("category", v as never)} />
      <PillPicker label={i18n.t("Education level")} options={opts(EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS)} selected={local.educationLevel} onSelect={(v) => set("educationLevel", v as never)} />
      <Input label="Field of study" value={local.fieldOfStudy ?? ""} onChangeText={(x) => set("fieldOfStudy", x)} />
      <Input label="Certification / license" value={local.certification ?? ""} onChangeText={(x) => set("certification", x)} />

      <NumberRow label={i18n.t("Desired salary range")} minKey="salaryMin" maxKey="salaryMax" local={local} set={set} />
      <PillPicker label={i18n.t("Currency")} options={CURRENCIES.map((c) => ({ value: c, label: c }))} selected={local.currency} onSelect={(v) => set("currency", v as never)} />

      <PillPicker label={i18n.t("Visa / residency status")} options={opts(VISA_STATUSES, VISA_STATUS_LABELS)} selected={local.visaStatus} onSelect={(v) => set("visaStatus", v as never)} />
      <PillPicker label={i18n.t("Notice period")} options={opts(NOTICE_PERIODS, NOTICE_PERIOD_LABELS)} selected={local.noticePeriod} onSelect={(v) => set("noticePeriod", v as never)} />

      <SwitchRow label={i18n.t("Has driving license")} k="hasDrivingLicense" local={local} set={set} />
      <Input label="Driving license type" value={local.drivingLicenseType ?? ""} onChangeText={(x) => set("drivingLicenseType", x)} />

      <PillPicker label={i18n.t("Language")} options={languages.map((l) => ({ value: l.name, label: l.name }))} selected={local.language} onSelect={(v) => set("language", v as never)} />
      <PillPicker label={i18n.t("Language proficiency")} options={opts(LANGUAGE_LEVELS, LANGUAGE_LEVEL_LABELS)} selected={local.languageLevel} onSelect={(v) => set("languageLevel", v as never)} />

      <PillPicker
        label={i18n.t("Active within (days)")}
        options={LAST_ACTIVE_DAYS.map((d) => ({ value: d, label: d }))}
        selected={local.lastActiveWithinDays ? String(local.lastActiveWithinDays) : undefined}
        onSelect={(v) => set("lastActiveWithinDays", v ? Number(v) : undefined)}
      />

      <Button label="Apply filters" onPress={apply} />
      <Button label="Clear" variant="secondary" onPress={clear} />
    </ScrollView>
  );
}
