import { useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, View, ScrollView, Pressable, useWindowDimensions, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as ImagePicker from "expo-image-picker";
import {
  companyDetailsSchema, type AccountKind, type CompanyDetailsInput,
  contactSchema, type ContactInput,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, Avatar, CityCountryField, KeyboardFormScrollView, PhoneInput, SearchSelectField, SegmentedControl, IconButton } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { uploadPublicImage } from "../../src/profile/storage";
import { SetupProgress } from "../../src/profile/SetupProgress";
import { useAuth } from "../../src/auth/useAuth";
import { COMPANY_INDUSTRIES, COMPANY_SIZES, companySizeLabel } from "../../src/employer/companyOptions";
import { SOLO_TIER_ENABLED } from "../../src/billing/soloTier";
import { errorText } from "../../src/lib/userError";

const STEPS = [
  { key: "company", label: "Company" },
  { key: "about", label: "About" },
  { key: "contact", label: "Contact" },
] as const;

type StepProps = { onNext: () => void; onBack: () => void; isFirst: boolean; isLast: boolean };
type Profile = ReturnType<typeof useEmployerProfile>;

export default function CompanySetup() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const profile = useEmployerProfile();
  const { completeOnboarding } = useAuth();

  const goTo = (i: number) => {
    const clamped = Math.max(0, Math.min(STEPS.length - 1, i));
    setIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: true });
  };
  const finish = async () => {
    const { error } = await completeOnboarding();
    if (error) {
      Alert.alert(i18n.t("Couldn't finish setup"), error);
      return;
    }
    profile.invalidate();
    router.replace("/(employer)/home");
  };
  const next = () => (index >= STEPS.length - 1 ? void finish() : goTo(index + 1));
  const back = () => (index <= 0 ? void skip() : goTo(index - 1));

  // "Do it later" — same reasoning as the seeker flow: this marks the
  // onboarding *flow* as seen, not the company profile as complete. It must
  // write `onboarding_completed` because the root Guard redirects straight back
  // here while the flag is false, so `router.back()` alone did nothing.
  const skip = async () => {
    const { error } = await completeOnboarding();
    if (error) {
      Alert.alert(i18n.t("Couldn't skip setup"), error);
      return;
    }
    profile.invalidate();
    router.replace("/(employer)/home");
  };
  const stepProps: StepProps = { onNext: next, onBack: back, isFirst: index === 0, isLast: index === STEPS.length - 1 };

  const c: any = profile.data ?? {};
  const stepsDone = [!!c.company_name, !!c.description, !!(c.contact_email || c.contact_phone)];
  const leftCount = profile.data ? stepsDone.filter((d) => !d).length : undefined;

  const pages: ReactNode[] = [
    <CompanyStep key="company" profile={profile} {...stepProps} />,
    <AboutStep key="about" profile={profile} {...stepProps} />,
    <ContactStep key="contact" profile={profile} {...stepProps} />,
  ];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <View style={{ paddingHorizontal: t.spacing.md, paddingTop: t.spacing.sm, gap: t.spacing.md }}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
          <Display raw style={{ fontSize: 22 }}>{i18n.t("Complete your company")}</Display>
          <IconButton icon="close" label="Do this later" onPress={() => void skip()} />
        </View>
        <SetupProgress steps={STEPS as unknown as { key: string; label: string }[]} index={index} onJump={goTo} done={stepsDone} leftCount={leftCount} />
      </View>

      <ScrollView ref={scrollRef} horizontal pagingEnabled scrollEnabled={false} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {pages.map((page, i) => (
          <View key={STEPS[i].key} style={{ width }}>{page}</View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function StepShell({ children, onBack, onNext, isFirst, isLast, nextLabel, loading }: {
  children: ReactNode; onBack: () => void; onNext: () => void; isFirst: boolean; isLast: boolean; nextLabel?: string; loading?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flex: 1 }}>
      <KeyboardFormScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.sm, paddingBottom: t.spacing.xl * 2 }}>
        {children}
      </KeyboardFormScrollView>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm, padding: t.spacing.md, borderTopWidth: 1, borderTopColor: t.color.line, backgroundColor: t.color.paper }}>
        {!isFirst ? <View style={{ flex: 1 }}><Button label="Back" variant="secondary" onPress={onBack} /></View> : null}
        <View style={{ flex: 2 }}><Button label={nextLabel ?? (isLast ? "Finish" : "Continue")} loading={loading} onPress={onNext} /></View>
      </View>
    </View>
  );
}

function CompanyStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const c: any = data ?? {};
  const [logo, setLogo] = useState<string | undefined>(c.logo_url ?? undefined);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  // Company or one-person operation. Set from the sign-up metadata, and
  // changeable here because an account created through OAuth carries no
  // metadata at all and would otherwise be stuck as a company.
  const [kind, setKind] = useState<AccountKind>(c.account_kind === "individual" ? "individual" : "company");
  const [license, setLicense] = useState<string>(c.trade_license_no ?? "");
  const individual = kind === "individual";
  const { control, handleSubmit, formState } = useForm<CompanyDetailsInput>({
    resolver: zodResolver(companyDetailsSchema) as Resolver<CompanyDetailsInput>,
    defaultValues: {
      company_name: c.company_name ?? "", industry: c.industry ?? "", size: c.size ?? "",
      hq_location: c.hq_location ?? "", website: c.website ?? "",
    },
  });

  const pickLogo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6, allowsEditing: true, aspect: [1, 1] });
    if (r.canceled || !uid) return;
    setUploadingLogo(true);
    try {
      const url = await uploadPublicImage("company-logos", uid, r.assets[0].uri);
      setLogo(url);
      await supabase.from("employer_profiles").update({ logo_url: url }).eq("profile_id", uid);
      invalidate();
    } catch (e: any) {
      Alert.alert(tr("Couldn't upload the photo"), errorText(e, tr));
    } finally { setUploadingLogo(false); }
  };

  const submit = handleSubmit(async (v) => {
    if (!uid) return;
    // The kind goes through an RPC, not a column update: it decides which
    // products the account may buy, so it is refused while a subscription from
    // the other family is live.
    const { error: kindError } = await supabase.rpc("set_account_kind", {
      p_kind: kind,
      // Omitted rather than null: the function keeps whatever licence is on
      // file when it is not given one, and null would be the same thing said
      // less clearly.
      ...(individual && license.trim() ? { p_trade_license: license.trim() } : {}),
    });
    if (kindError) { Alert.alert(tr("Couldn't save"), errorText(kindError, tr)); return; }
    const { error } = await supabase.from("employer_profiles").update({
      logo_url: logo ?? null, company_name: v.company_name, industry: v.industry,
      size: v.size, hq_location: v.hq_location, website: v.website || null,
    }).eq("profile_id", uid);
    if (error) { Alert.alert(tr("Couldn't save"), errorText(error, tr)); return; }
    invalidate();
    onNext();
  });

  return (
    <StepShell onBack={onBack} onNext={submit} isFirst={isFirst} isLast={isLast} nextLabel="Save & continue" loading={formState.isSubmitting}>
      {SOLO_TIER_ENABLED ? (
        <>
          <Text raw style={{ color: t.color.muted }}>{tr("Who is hiring?")}</Text>
          <SegmentedControl
            value={kind}
            onChange={setKind}
            options={[
              { value: "company", label: "A company" },
              { value: "individual", label: "Just me" },
            ]}
          />
        </>
      ) : null}
      <Text raw style={{ color: t.color.muted }}>
        {tr(individual
          ? "Candidates see this when you contact them."
          : "Tell candidates about your company.")}
      </Text>
      <Pressable accessibilityRole="button" disabled={uploadingLogo} onPress={pickLogo} hitSlop={t.spacing.sm} style={{ alignSelf: "flex-start", opacity: uploadingLogo ? 0.7 : 1 }}>
        <Avatar uri={logo} monogram={(c.company_name?.[0] ?? "C").toUpperCase()} logo />
        {uploadingLogo ? <ActivityIndicator color={t.color.primary} style={{ marginTop: t.spacing.xs }} /> : <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, marginTop: t.spacing.xs }}>Change logo</Text>}
      </Pressable>
      <Controller control={control} name="company_name" render={({ field, fieldState }) => (<Input label={individual ? "Your name or business name" : "Company name"} value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      {/* Optional, per the freelance spec: "an optional business or trade
          license field rather than a mandatory company registration". */}
      {individual ? (
        <Input label="Trade licence number (optional)" value={license} onChangeText={setLicense} autoCapitalize="characters" />
      ) : null}
      <Controller control={control} name="industry" render={({ field }) => (<SearchSelectField label="Industry" value={field.value ?? undefined} options={COMPANY_INDUSTRIES.map((value) => ({ value, label: tr(value) }))} onChange={(value) => field.onChange(value ?? "")} searchPlaceholder="Search industries" />)} />
      <Controller control={control} name="size" render={({ field }) => (<SearchSelectField label="Company size" value={field.value ?? undefined} options={COMPANY_SIZES.map((value) => ({ value, label: companySizeLabel(value, tr) ?? value }))} onChange={(value) => field.onChange(value ?? "")} />)} />
      <Controller control={control} name="hq_location" render={({ field }) => (<CityCountryField cityLabel="Headquarters city" countryLabel="Headquarters country" value={field.value ?? ""} onChange={field.onChange} />)} />
      <Controller control={control} name="website" render={({ field, fieldState }) => (<Input label="Website" autoCapitalize="none" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
    </StepShell>
  );
}

function AboutStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const c: any = data ?? {};
  const [description, setDescription] = useState<string>(c.description ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!uid) return;
    setSaving(true);
    const { error } = await supabase.from("employer_profiles").update({ description }).eq("profile_id", uid);
    setSaving(false);
    if (error) { Alert.alert(tr("Couldn't save"), errorText(error, tr)); return; }
    invalidate();
    onNext();
  };

  return (
    <StepShell onBack={onBack} onNext={save} isFirst={isFirst} isLast={isLast} nextLabel="Save & continue" loading={saving}>
      <Display style={{ fontSize: 18 }}>About the company</Display>
      <Text raw style={{ color: t.color.muted }}>{tr("What does your company do, and what's it like to work there?")}</Text>
      <Input label="Description" value={description} onChangeText={setDescription} multiline />
    </StepShell>
  );
}

function ContactStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const c: any = data ?? {};
  const { control, handleSubmit, formState } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema) as Resolver<ContactInput>,
    defaultValues: { contact_name: c.contact_name ?? "", contact_email: c.contact_email ?? "", contact_phone: c.contact_phone ?? "" },
  });

  const submit = handleSubmit(async (v) => {
    if (!uid) return;
    const { error } = await supabase.from("employer_profiles").update({
      contact_name: v.contact_name, contact_email: v.contact_email || null, contact_phone: v.contact_phone,
    }).eq("profile_id", uid);
    if (error) { Alert.alert(tr("Couldn't save"), errorText(error, tr)); return; }
    invalidate();
    onNext();
  });

  return (
    <StepShell onBack={onBack} onNext={submit} isFirst={isFirst} isLast={isLast} nextLabel="Finish" loading={formState.isSubmitting}>
      <Display style={{ fontSize: 18 }}>Contact</Display>
      <Controller control={control} name="contact_name" render={({ field, fieldState }) => (<Input label="Primary contact name" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="contact_email" render={({ field, fieldState }) => (<Input label="Contact email" autoCapitalize="none" keyboardType="email-address" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="contact_phone" render={({ field, fieldState }) => (<PhoneInput label="Contact phone" value={field.value ?? ""} onChange={field.onChange} error={fieldState.error?.message} />)} />
    </StepShell>
  );
}
