import { useRef, useState, type ReactNode } from "react";
import { View, ScrollView, Pressable, useWindowDimensions, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import {
  aboutSchema, type AboutInput,
  experienceSchema, type ExperienceInput,
  educationSchema, type EducationInput,
  missingSections,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, Avatar, Chip } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { uploadPublicImage, uploadCv } from "../../src/profile/storage";
import { addSkill, removeSkill, searchPredefined } from "../../src/profile/skills";
import { formatDateInput } from "../../src/lib/dateInput";
import { SetupProgress } from "../../src/profile/SetupProgress";
import { useAuth } from "../../src/auth/useAuth";

const STEPS = [
  { key: "about", label: "About" },
  { key: "experience", label: "Experience" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills" },
  { key: "cv", label: "CV" },
] as const;

type StepProps = {
  onNext: () => void;
  onBack: () => void;
  isFirst: boolean;
  isLast: boolean;
};

export default function ProfileSetup() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const profile = useSeekerProfile();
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
    router.replace("/(seeker)/home");
  };
  const next = () => (index >= STEPS.length - 1 ? void finish() : goTo(index + 1));
  const back = () => (index <= 0 ? router.back() : goTo(index - 1));

  const stepProps: StepProps = {
    onNext: next,
    onBack: back,
    isFirst: index === 0,
    isLast: index === STEPS.length - 1,
  };

  // Per-step completion + the same "N left" metric the profile screen shows, so
  // progress is visible inside the flow (not just "you're on step 5").
  const d = profile.data;
  const stepsDone = [
    !!d?.base?.avatar_url && !!d?.seeker?.headline && !!d?.seeker?.bio,
    (d?.experience?.length ?? 0) >= 1,
    (d?.education?.length ?? 0) >= 1,
    (d?.skills?.length ?? 0) >= 3,
    !!d?.seeker?.cv_url,
  ];
  const leftCount = d
    ? missingSections({
        hasPhoto: !!d.base?.avatar_url,
        hasHeadline: !!d.seeker?.headline,
        hasBio: !!d.seeker?.bio,
        experienceCount: d.experience?.length ?? 0,
        educationCount: d.education?.length ?? 0,
        skillCount: d.skills?.length ?? 0,
        hasCv: !!d.seeker?.cv_url,
      }).length
    : undefined;

  const pages: ReactNode[] = [
    <AboutStep key="about" profile={profile} {...stepProps} />,
    <ExperienceStep key="experience" profile={profile} {...stepProps} />,
    <EducationStep key="education" profile={profile} {...stepProps} />,
    <SkillsStep key="skills" profile={profile} {...stepProps} />,
    <CvStep key="cv" profile={profile} {...stepProps} />,
  ];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <View style={{ paddingHorizontal: t.spacing.md, paddingTop: t.spacing.sm, gap: t.spacing.md }}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
          <Display raw style={{ fontSize: 22 }}>{i18n.t("Complete your profile")}</Display>
          <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("Close")} hitSlop={12} onPress={() => router.back()}>
            <Text raw style={{ color: t.color.muted, fontSize: 22, fontFamily: t.font.family.uiBold }}>✕</Text>
          </Pressable>
        </View>
        <SetupProgress
          steps={STEPS as unknown as { key: string; label: string }[]}
          index={index}
          onJump={goTo}
          done={stepsDone}
          leftCount={leftCount}
        />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          scrollEnabled={false}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {pages.map((page, i) => (
            <View key={STEPS[i].key} style={{ width }}>
              {page}
            </View>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type Profile = ReturnType<typeof useSeekerProfile>;

/** Vertical scroll body + sticky-feeling Back/Continue footer shared by steps. */
function StepShell({
  children,
  onBack,
  onNext,
  isFirst,
  isLast,
  nextLabel,
  loading,
}: {
  children: ReactNode;
  onBack: () => void;
  onNext: () => void;
  isFirst: boolean;
  isLast: boolean;
  nextLabel?: string;
  loading?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm, paddingBottom: t.spacing.xl }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          gap: t.spacing.sm,
          padding: t.spacing.md,
          borderTopWidth: 1,
          borderTopColor: t.color.line,
          backgroundColor: t.color.paper,
        }}
      >
        {!isFirst ? (
          <View style={{ flex: 1 }}>
            <Button label="Back" variant="secondary" onPress={onBack} />
          </View>
        ) : null}
        <View style={{ flex: 2 }}>
          <Button label={nextLabel ?? (isLast ? "Finish" : "Continue")} loading={loading} onPress={onNext} />
        </View>
      </View>
    </View>
  );
}

function AboutStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { uid, data, invalidate } = profile;
  const [photo, setPhoto] = useState<string | undefined>(data?.base?.avatar_url ?? undefined);
  const { t: tr } = useI18n();
  const { control, handleSubmit, formState } = useForm<AboutInput>({
    resolver: zodResolver(aboutSchema),
    defaultValues: {
      headline: data?.seeker?.headline ?? "",
      bio: data?.seeker?.bio ?? "",
      location: data?.seeker?.location ?? "",
      phone: data?.seeker?.phone ?? "",
    },
  });

  const pickPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6, allowsEditing: true, aspect: [1, 1] });
    if (r.canceled || !uid) return;
    try {
      const url = await uploadPublicImage("avatars", uid, r.assets[0].uri);
      setPhoto(url);
      await supabase.from("profiles").update({ avatar_url: url }).eq("id", uid);
      invalidate();
    } catch (e: any) {
      Alert.alert(tr("Couldn't upload the photo"), e?.message ?? tr("Please try again."));
    }
  };

  const submit = handleSubmit(async (v) => {
    if (!uid) return;
    const { error } = await supabase
      .from("job_seeker_profiles")
      .update({ headline: v.headline, bio: v.bio, location: v.location, phone: v.phone })
      .eq("profile_id", uid);
    if (error) { Alert.alert(tr("Couldn't save"), error.message); return; }
    invalidate();
    onNext();
  });

  return (
    <StepShell onBack={onBack} onNext={submit} isFirst={isFirst} isLast={isLast} nextLabel="Save & continue" loading={formState.isSubmitting}>
      <Text raw style={{ color: t.color.muted }}>{tr("Tell employers who you are.")}</Text>
      <Pressable onPress={pickPhoto} style={{ alignSelf: "flex-start" }}>
        <Avatar uri={photo} monogram={(data?.base?.full_name?.[0] ?? "U").toUpperCase()} />
        <Text style={{ color: t.color.primary, fontSize: 13, marginTop: 4 }}>Change photo</Text>
      </Pressable>
      <Controller control={control} name="headline" render={({ field, fieldState }) => (
        <Input label="Headline" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="bio" render={({ field, fieldState }) => (
        <Input label="About" value={field.value ?? ""} onChangeText={field.onChange} multiline error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="location" render={({ field, fieldState }) => (
        <Input label="Location" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="phone" render={({ field, fieldState }) => (
        <Input label="Phone" value={field.value ?? ""} onChangeText={(x) => field.onChange(x.replace(/[^0-9]/g, ""))} keyboardType="number-pad" error={fieldState.error?.message} />
      )} />
    </StepShell>
  );
}

function ExperienceStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const { control, handleSubmit, reset, formState } = useForm<ExperienceInput>({
    resolver: zodResolver(experienceSchema) as Resolver<ExperienceInput>,
    defaultValues: { title: "", company: "", start_date: "", end_date: "", is_current: false, description: "" },
  });

  const add = handleSubmit(async (v) => {
    if (!uid) return;
    const { error } = await supabase.from("work_experience").insert({
      profile_id: uid, title: v.title, company: v.company, start_date: v.start_date,
      end_date: v.is_current ? null : (v.end_date || null), is_current: v.is_current, description: v.description,
    });
    if (error) { Alert.alert(tr("Couldn't save"), error.message); return; }
    reset({ title: "", company: "", start_date: "", end_date: "", is_current: false, description: "" });
    invalidate();
  });
  const remove = async (id: string) => { await supabase.from("work_experience").delete().eq("id", id); invalidate(); };

  return (
    <StepShell onBack={onBack} onNext={onNext} isFirst={isFirst} isLast={isLast}>
      <Display style={{ fontSize: 18 }}>Work experience</Display>
      {(data?.experience ?? []).map((e: any) => (
        <View key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{e.title}</Text>
            <Text raw style={{ color: t.color.muted, fontSize: 12 }}>{`${e.company} · ${e.start_date?.slice(0, 4) ?? ""}`}</Text>
          </View>
          <Text onPress={() => remove(e.id)} style={{ color: t.color.danger, fontSize: 12 }}>Delete</Text>
        </View>
      ))}
      <Display style={{ fontSize: 15, marginTop: 6 }}>Add an entry</Display>
      <Controller control={control} name="title" render={({ field, fieldState }) => (<Input label="Job title" value={field.value} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
      <Controller control={control} name="company" render={({ field, fieldState }) => (<Input label="Company" value={field.value} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
      <Controller control={control} name="start_date" render={({ field, fieldState }) => (<Input label="Start date (YYYY-MM-DD)" value={field.value} onChangeText={(x) => field.onChange(formatDateInput(x))} keyboardType="number-pad" maxLength={10} placeholder="2022-01-15" error={fieldState.error?.message} />)} />
      <Controller control={control} name="end_date" render={({ field, fieldState }) => (<Input label="End date (blank if current)" value={field.value ?? ""} onChangeText={(x) => field.onChange(formatDateInput(x))} keyboardType="number-pad" maxLength={10} placeholder="2024-06-30" error={fieldState.error?.message} />)} />
      <Button label="Add experience" variant="secondary" loading={formState.isSubmitting} onPress={add} />
    </StepShell>
  );
}

function EducationStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const parseYear = (x: string): number | null => {
    const digits = x.replace(/\D/g, "").slice(0, 4);
    return digits ? parseInt(digits, 10) : null;
  };
  const { control, handleSubmit, reset, formState } = useForm<EducationInput>({
    resolver: zodResolver(educationSchema) as Resolver<EducationInput>,
    defaultValues: { institution: "", degree: "", field_of_study: "", start_year: null, end_year: null, description: "" },
  });

  const add = handleSubmit(async (v) => {
    if (!uid) return;
    const { error } = await supabase.from("education").insert({
      profile_id: uid, institution: v.institution, degree: v.degree, field_of_study: v.field_of_study,
      start_year: v.start_year, end_year: v.end_year, description: v.description,
    });
    if (error) { Alert.alert(tr("Couldn't save"), error.message); return; }
    reset({ institution: "", degree: "", field_of_study: "", start_year: null, end_year: null, description: "" });
    invalidate();
  });
  const remove = async (id: string) => { await supabase.from("education").delete().eq("id", id); invalidate(); };

  return (
    <StepShell onBack={onBack} onNext={onNext} isFirst={isFirst} isLast={isLast}>
      <Display style={{ fontSize: 18 }}>Education</Display>
      {(data?.education ?? []).map((e: any) => (
        <View key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{e.degree || e.institution}</Text>
            <Text raw style={{ color: t.color.muted, fontSize: 12 }}>{`${e.institution} · ${e.end_year ?? ""}`}</Text>
          </View>
          <Text onPress={() => remove(e.id)} style={{ color: t.color.danger, fontSize: 12 }}>Delete</Text>
        </View>
      ))}
      <Display style={{ fontSize: 15, marginTop: 6 }}>Add an entry</Display>
      <Controller control={control} name="institution" render={({ field, fieldState }) => (<Input label="Institution" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="degree" render={({ field }) => (<Input label="Degree" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="field_of_study" render={({ field }) => (<Input label="Field of study" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="end_year" render={({ field, fieldState }) => (<Input label="Graduation year" value={field.value ? String(field.value) : ""} onChangeText={(x) => field.onChange(parseYear(x))} keyboardType="number-pad" maxLength={4} placeholder="2024" error={fieldState.error?.message} />)} />
      <Button label="Add education" variant="secondary" loading={formState.isSubmitting} onPress={add} />
    </StepShell>
  );
}

function SkillsStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { uid, data, invalidate } = profile;
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<{ id: string; name: string }[]>([]);

  const onSearch = async (x: string) => {
    setTerm(x);
    setResults(x.length >= 2 ? await searchPredefined(x) : []);
  };
  const link = async (name: string) => {
    if (!uid) return;
    await addSkill(name);
    setTerm(""); setResults([]);
    invalidate();
  };
  const unlink = async (id: string) => { if (uid) { await removeSkill(uid, id); invalidate(); } };

  return (
    <StepShell onBack={onBack} onNext={onNext} isFirst={isFirst} isLast={isLast}>
      <Display style={{ fontSize: 18 }}>Skills</Display>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {(data?.skills ?? []).map((s: any) => (<Chip key={s.id} label={s.name} onRemove={() => unlink(s.id)} />))}
      </View>
      <Input label="Search or add a skill" value={term} onChangeText={onSearch} autoCapitalize="none" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {results.map((r) => (
          <Text key={r.id} onPress={() => link(r.name)} style={{ color: t.color.primary }}>+ {r.name}</Text>
        ))}
      </View>
      {term.length >= 2 && !results.some((r) => r.name.toLowerCase() === term.toLowerCase()) ? (
        <Button label={`Add "${term.trim()}" as a custom skill`} variant="secondary" onPress={() => link(term)} />
      ) : null}
    </StepShell>
  );
}

function CvStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const [busy, setBusy] = useState(false);
  const hasCv = !!data?.seeker?.cv_url;

  const pickCv = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
    if (r.canceled || !uid) return;
    const file = r.assets[0];
    if ((file.size ?? 0) > 5 * 1024 * 1024) { Alert.alert(tr("File too large"), tr("CV must be 5 MB or smaller.")); return; }
    setBusy(true);
    try {
      const path = await uploadCv(uid, file.uri);
      const { error } = await supabase.from("job_seeker_profiles").update({ cv_url: path }).eq("profile_id", uid);
      if (error) throw error;
      invalidate();
      Alert.alert(tr("CV uploaded"));
    } catch (e: any) {
      Alert.alert(tr("Couldn't upload the CV"), e?.message ?? tr("Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StepShell onBack={onBack} onNext={onNext} isFirst={isFirst} isLast={isLast} nextLabel="Finish">
      <Display style={{ fontSize: 18 }}>CV / Résumé</Display>
      <Text raw style={{ color: t.color.muted }}>
        {hasCv ? tr("Your CV is uploaded. You can replace it anytime.") : tr("Upload a PDF CV (max 5 MB).")}
      </Text>
      <Button label={hasCv ? "Replace CV" : "Upload CV (PDF, ≤5 MB)"} variant="secondary" loading={busy} onPress={pickCv} />
    </StepShell>
  );
}
