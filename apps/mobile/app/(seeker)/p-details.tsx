import { useEffect, useState } from "react";
import { Alert, Switch, View } from "react-native";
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
  COUNTRY_BY_CODE,
  seekerDetailsSchema,
} from "@talentsouq/shared";
import { Button, Chip, DateField, Input, PillPicker, SearchSelectField, Text, FormLayout, FormSection, SaveBar } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { errorText } from "../../src/lib/userError";
import { countryNameOptions } from "../../src/lib/countryOptions";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useWorkCountries } from "../../src/lib/useAppSettings";
import {
  addCertification,
  fetchLanguages,
  removeCertification,
  removeSeekerLanguage,
  setSeekerLanguage,
} from "../../src/profile/seekerAttributes";
import type { LanguageLevel } from "@talentsouq/shared";

const CURRENCIES = ["AED", "SAR", "QAR", "KWD", "BHD", "OMR", "USD"] as const;
/** Where job match emails look (v3). "*" is Anywhere; none chosen means the home country. */
const ANYWHERE = "*";
const MAX_CITIES = 10;

const MAX_BIRTH_YEAR = new Date().getFullYear() - 14;

type ScalarState = {
  date_of_birth: string;
  gender: string | undefined;
  nationality: string;
  willing_to_relocate: boolean;
  visa_status: string | undefined;
  notice_period: string | undefined;
  has_driving_license: boolean;
  driving_license_type: string;
  education_level: string | undefined;
  field_of_study: string;
  total_experience_years: string;
  desired_salary: string;
  desired_salary_currency: string | undefined;
  preferred_countries: string[];
  preferred_cities: string;
};

const digits = (x: string, max = 9) => x.replace(/\D/g, "").slice(0, max);

export default function EditDetails() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { uid, data, invalidate } = useSeekerProfile();
  const s = data?.seeker as any;

  const [form, setForm] = useState<ScalarState>({
    date_of_birth: s?.date_of_birth ?? "",
    gender: s?.gender ?? undefined,
    nationality: s?.nationality ?? "",
    willing_to_relocate: !!s?.willing_to_relocate,
    visa_status: s?.visa_status ?? undefined,
    notice_period: s?.notice_period ?? undefined,
    has_driving_license: !!s?.has_driving_license,
    driving_license_type: s?.driving_license_type ?? "",
    education_level: s?.education_level ?? undefined,
    field_of_study: s?.field_of_study ?? "",
    total_experience_years: s?.total_experience_years != null ? String(s.total_experience_years) : "",
    desired_salary: s?.desired_salary != null ? String(s.desired_salary) : "",
    desired_salary_currency: s?.desired_salary_currency ?? undefined,
    preferred_countries: Array.isArray(s?.preferred_countries) ? s.preferred_countries : [],
    preferred_cities: Array.isArray(s?.preferred_cities) ? s.preferred_cities.join(", ") : "",
  });
  const [, setSaving] = useState(false);
  const [allLanguages, setAllLanguages] = useState<{ id: string; name: string }[]>([]);
  const [certTerm, setCertTerm] = useState("");

  useEffect(() => {
    fetchLanguages().then(setAllLanguages);
  }, []);

  // Save is offered only once something here has changed (languages and
  // certifications save the moment they are added, so they never make it dirty).
  const [dirty, setDirty] = useState(false);
  const set = <K extends keyof ScalarState>(k: K, v: ScalarState[K]) => {
    setDirty(true);
    setForm((p) => ({ ...p, [k]: v }));
  };
  const opts = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
    values.map((v) => ({ value: v, label: i18n.t(labels[v]) }));

  // The admin's list, plus any country the candidate already picked that the
  // admin has since removed (so they can still see it and switch it off).
  const adminCountries = useWorkCountries();
  const workCountries = [...adminCountries, ...form.preferred_countries.filter((c) => c !== ANYWHERE && !adminCountries.includes(c))];

  const toggleCountry = (code: string) => {
    const cur = form.preferred_countries;
    if (code === ANYWHERE) return set("preferred_countries", cur.includes(ANYWHERE) ? [] : [ANYWHERE]);
    const without = cur.filter((c) => c !== ANYWHERE);
    set("preferred_countries", without.includes(code) ? without.filter((c) => c !== code) : [...without, code]);
  };
  const countryLabel = (code: string) => {
    const c = COUNTRY_BY_CODE[code];
    if (!c) return code;
    const name = i18n.language === "ar" ? c.ar : c.en;
    // Refresh is type-led and avoids emoji (see Flag): the name alone.
    return t.design === "refresh" ? name : `${c.flag} ${name}`;
  };

  const seekerLanguages: { id: string; name: string; level: string }[] = data?.languages ?? [];
  const seekerCerts: { id: string; name: string }[] = data?.certifications ?? [];
  const addedLangIds = new Set(seekerLanguages.map((l) => l.id));
  const availableLanguages = allLanguages.filter((l) => !addedLangIds.has(l.id));

  const onAddLanguage = async (languageId: string | undefined) => {
    if (!uid || !languageId) return;
    try {
      await setSeekerLanguage(uid, languageId, "conversational");
      invalidate();
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't save"), errorText(e, i18n.t));
    }
  };
  const onSetLevel = async (languageId: string, level: LanguageLevel) => {
    if (!uid) return;
    await setSeekerLanguage(uid, languageId, level);
    invalidate();
  };
  const onRemoveLanguage = async (languageId: string) => {
    if (!uid) return;
    await removeSeekerLanguage(uid, languageId);
    invalidate();
  };

  const onAddCert = async (name: string) => {
    if (!uid || !name.trim()) return;
    try {
      await addCertification(name.trim());
      setCertTerm("");
      invalidate();
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't save"), errorText(e, i18n.t));
    }
  };
  const onRemoveCert = async (id: string) => {
    if (!uid) return;
    await removeCertification(uid, id);
    invalidate();
  };

  const onSave = async (): Promise<boolean> => {
    if (!uid) return false;
    const parsed = seekerDetailsSchema.safeParse({
      date_of_birth: form.date_of_birth,
      gender: form.gender ?? "",
      nationality: form.nationality,
      willing_to_relocate: form.willing_to_relocate,
      visa_status: form.visa_status ?? "",
      notice_period: form.notice_period ?? "",
      has_driving_license: form.has_driving_license,
      driving_license_type: form.driving_license_type,
      education_level: form.education_level ?? "",
      field_of_study: form.field_of_study,
      total_experience_years: form.total_experience_years ? Number(form.total_experience_years) : null,
      desired_salary: form.desired_salary ? Number(form.desired_salary) : null,
      desired_salary_currency: form.desired_salary_currency ?? "",
    });
    if (!parsed.success) {
      Alert.alert(i18n.t("Check your details"), i18n.t(parsed.error.issues[0]?.message ?? "Please review the form."));
      return false;
    }
    setSaving(true);
    const cities = [...new Set(form.preferred_cities.split(/[,،]/).map((c) => c.trim()).filter(Boolean))].slice(0, MAX_CITIES);
    const { error } = await supabase
      .from("job_seeker_profiles")
      .update({ ...parsed.data, preferred_countries: form.preferred_countries, preferred_cities: cities })
      .eq("profile_id", uid);
    setSaving(false);
    if (error) {
      Alert.alert(i18n.t("Couldn't save"), errorText(error, i18n.t));
      return false;
    }
    invalidate();
    setDirty(false);
    return true;
  };

  return (
    <FormLayout
      title="Details"
      hint="What employers filter by. Only add what you're happy to share."
      footer={<SaveBar dirty={dirty} onSave={onSave} onDone={() => router.back()} />}
    >
      <FormSection title="Personal">
        <DateField mode="date" label="Date of birth" value={form.date_of_birth} onChange={(value) => set("date_of_birth", value)} maxYear={MAX_BIRTH_YEAR} optional />
        <PillPicker label={i18n.t("Gender")} options={opts(GENDERS, GENDER_LABELS)} selected={form.gender} onSelect={(v) => set("gender", v)} />
        <SearchSelectField label="Nationality" value={form.nationality || undefined} options={countryNameOptions(i18n.language)} onChange={(x) => set("nationality", x ?? "")} searchPlaceholder="Search country" />
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>{i18n.t("Willing to relocate")}</Text>
          <Switch value={form.willing_to_relocate} onValueChange={(v) => set("willing_to_relocate", v)} />
        </View>
      </FormSection>
      <FormSection title="Work status">
        <PillPicker label={i18n.t("Visa / residency status")} options={opts(VISA_STATUSES, VISA_STATUS_LABELS)} selected={form.visa_status} onSelect={(v) => set("visa_status", v)} />
        <PillPicker label={i18n.t("Notice period")} options={opts(NOTICE_PERIODS, NOTICE_PERIOD_LABELS)} selected={form.notice_period} onSelect={(v) => set("notice_period", v)} />
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: t.font.size.meta, color: t.color.ink }}>{i18n.t("Has driving license")}</Text>
          <Switch value={form.has_driving_license} onValueChange={(v) => set("has_driving_license", v)} />
        </View>
        {form.has_driving_license ? (
          <Input label="Driving license type" value={form.driving_license_type} onChangeText={(x) => set("driving_license_type", x)} />
        ) : null}
      </FormSection>
      <FormSection title="Where you want to work">
        <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>
          {i18n.t("Job match emails only include jobs in these countries. Remote jobs are always included. Pick none to get jobs in your home country, plus every Gulf country if you're willing to relocate.")}
        </Text>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
          <Chip label={i18n.t("Anywhere")} selected={form.preferred_countries.includes(ANYWHERE)} onPress={() => toggleCountry(ANYWHERE)} />
          {workCountries.map((code) => (
            <Chip key={code} label={countryLabel(code)} selected={form.preferred_countries.includes(code)} onPress={() => toggleCountry(code)} />
          ))}
        </View>
        <Input
          label="Preferred cities"
          value={form.preferred_cities}
          onChangeText={(x) => set("preferred_cities", x)}
          placeholder="Dubai, Abu Dhabi"
        />
      </FormSection>
      <FormSection title="Education & experience">
        <PillPicker label={i18n.t("Education level")} options={opts(EDUCATION_LEVELS, EDUCATION_LEVEL_LABELS)} selected={form.education_level} onSelect={(v) => set("education_level", v)} />
        <Input label="Field of study" value={form.field_of_study} onChangeText={(x) => set("field_of_study", x)} />
        <Input
          label="Total years of experience"
          value={form.total_experience_years}
          onChangeText={(x) => set("total_experience_years", digits(x, 2))}
          keyboardType="number-pad"
        />
      </FormSection>
      <FormSection title="Pay">
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm, alignItems: "flex-end" }}>
          <View style={{ flex: 1 }}>
            <Input
              label="Desired salary (monthly)"
              value={form.desired_salary}
              onChangeText={(x) => set("desired_salary", digits(x))}
              keyboardType="number-pad"
              placeholder="8000"
            />
          </View>
        </View>
        <PillPicker label={i18n.t("Currency")} options={CURRENCIES.map((c) => ({ value: c, label: c }))} selected={form.desired_salary_currency} onSelect={(v) => set("desired_salary_currency", v)} />
      </FormSection>
      <FormSection title="Languages">
        {/* Languages */}
        <View style={{ gap: 8 }}>
          {seekerLanguages.map((l) => (
            <View key={l.id} style={{ gap: 6, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.md, padding: t.spacing.sm }}>
              <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{i18n.t(l.name)}</Text>
                <Text onPress={() => onRemoveLanguage(l.id)} style={{ color: t.color.danger, fontSize: t.font.size.meta }}>Remove</Text>
              </View>
              <PillPicker
                options={opts(LANGUAGE_LEVELS, LANGUAGE_LEVEL_LABELS)}
                selected={l.level}
                clearable={false}
                onSelect={(v) => v && onSetLevel(l.id, v as LanguageLevel)}
              />
            </View>
          ))}
          {availableLanguages.length ? (
            <PillPicker
              label={i18n.t("Add a language")}
              options={availableLanguages.map((l) => ({ value: l.id, label: i18n.t(l.name) }))}
              selected={undefined}
              onSelect={onAddLanguage}
            />
          ) : null}
        </View>
      </FormSection>
      <FormSection title="Certifications / licenses">
        {/* Certifications */}
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {seekerCerts.length ? seekerCerts.map((c) => (
              <Chip key={c.id} label={c.name} onRemove={() => onRemoveCert(c.id)} />
            )) : <Text style={{ color: t.color.muted }}>{i18n.t("None yet.")}</Text>}
          </View>
          <Input label="Add a certification / license" value={certTerm} onChangeText={setCertTerm} />
          {certTerm.trim().length >= 2 ? (
            <Button label={i18n.t('Add "{name}"', { name: certTerm.trim() })} variant="secondary" onPress={() => onAddCert(certTerm)} />
          ) : null}
        </View>
      </FormSection>
    </FormLayout>
  );
}
