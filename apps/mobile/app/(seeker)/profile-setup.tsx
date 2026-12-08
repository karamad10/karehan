import { useRef, useState, type ReactNode } from "react";
import { View, ScrollView, useWindowDimensions, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useForm, Controller, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  aboutSchema, type AboutInput,
  experienceSchema, type ExperienceInput,
  educationSchema, type EducationInput,
  missingSections, formatHeadline, formatJobTitle,
} from "@talentsouq/shared";
import { Display, Text, Input, Button, Card, Chip, CvUploadField, DateField, Checkbox, RowActions, CountrySelect, PhoneInput, GradeField, KeyboardFormScrollView, IconButton } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useCvUpload } from "../../src/profile/useCvUpload";
import { AvatarPicker } from "../../src/profile/AvatarPicker";
import { CvPreview, type CvSection } from "../../src/profile/CvPreview";
import { addSkill, removeSkill, searchPredefined } from "../../src/profile/skills";
import { SetupProgress } from "../../src/profile/SetupProgress";
import { useAuth } from "../../src/auth/useAuth";
import { errorText } from "../../src/lib/userError";

const STEPS = [
  { key: "about", label: "About" },
  { key: "experience", label: "Experience" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills" },
  { key: "cv", label: "CV" },
  // The whole CV before saving it: testers finished the flow with no way to see
  // the result as a whole.
  { key: "review", label: "Review" },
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
  const back = () => (index <= 0 ? void skip() : goTo(index - 1));

  // "Do it later". This marks the onboarding *flow* as seen, not the profile as
  // complete — completeness is tracked separately and still drives the nudge on
  // Profile — so the user lands in the app and can finish whenever.
  //
  // It has to write `onboarding_completed`, not just navigate: the root Guard
  // redirects back to this screen on every render while the flag is false, so
  // `router.back()` alone was silently bounced and the X did nothing.
  const skip = async () => {
    const { error } = await completeOnboarding();
    if (error) {
      Alert.alert(i18n.t("Couldn't skip setup"), error);
      return;
    }
    profile.invalidate();
    router.replace("/(seeker)/home");
  };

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
    false,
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
    <ReviewStep key="review" profile={profile} {...stepProps} onEditSection={(section) => goTo(SECTION_STEP[section])} />,
  ];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <View style={{ paddingHorizontal: t.spacing.md, paddingTop: t.spacing.sm, gap: t.spacing.md }}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
          <Display raw style={{ fontSize: 22 }}>{i18n.t("Complete your profile")}</Display>
          <IconButton icon="close" label="Do this later" onPress={() => void skip()} />
        </View>
        <SetupProgress
          steps={STEPS as unknown as { key: string; label: string }[]}
          index={index}
          onJump={goTo}
          done={stepsDone}
          leftCount={leftCount}
        />
      </View>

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
      <KeyboardFormScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.sm, paddingBottom: t.spacing.xl * 2 }}
      >
        {children}
      </KeyboardFormScrollView>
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
  const router = useRouter();
  const { uid, data, invalidate } = profile;
  const { t: tr } = useI18n();
  const [fullName, setFullName] = useState<string | null>(null);
  const nameValue = fullName ?? data?.base?.full_name ?? "";
  const [nameError, setNameError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<AboutInput>({
    resolver: zodResolver(aboutSchema),
    defaultValues: {
      headline: data?.seeker?.headline ?? "",
      bio: data?.seeker?.bio ?? "",
      location: data?.seeker?.location ?? "",
      country_code: data?.seeker?.country_code ?? "",
      phone: data?.seeker?.phone ?? "",
    },
  });

  const submit = handleSubmit(async (v) => {
    if (!uid) return;
    const name = nameValue.replace(/\s+/g, " ").trim();
    if (name.length < 2) { setNameError(tr("Enter your full name")); return; }
    const { error: nameSaveError } = await supabase.from("profiles").update({ full_name: name.slice(0, 120) }).eq("id", uid);
    if (nameSaveError) { Alert.alert(tr("Couldn't save"), errorText(nameSaveError, tr)); return; }
    const { error } = await supabase
      .from("job_seeker_profiles")
      .update({ headline: v.headline ? formatHeadline(v.headline) : v.headline, bio: v.bio, location: v.location, country_code: v.country_code || null, phone: v.phone })
      .eq("profile_id", uid);
    if (error) { Alert.alert(tr("Couldn't save"), errorText(error, tr)); return; }
    invalidate();
    onNext();
  });

  return (
    <StepShell onBack={onBack} onNext={submit} isFirst={isFirst} isLast={isLast} nextLabel="Save & continue" loading={formState.isSubmitting}>
      {/* The fastest path for anyone with a CV: read it, check it, save it. */}
      <Card>
        <View style={{ gap: t.spacing.sm }}>
          <Text raw style={{ color: t.color.ink, fontFamily: t.font.family.uiBold }}>{tr("Have a CV? Let us fill this in for you.")}</Text>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {tr("Upload it and TalentAI reads your name, contact details, summary, experience, education and skills. You check everything before it's saved.")}
          </Text>
          <Button label="Fill from my CV" icon="ai" variant="secondary" size="sm" onPress={() => router.push("/(seeker)/cv-import")} />
        </View>
      </Card>
      <Text raw style={{ color: t.color.muted }}>{tr("Tell employers who you are.")}</Text>
      <AvatarPicker uid={uid} avatarUrl={data?.base?.avatar_url} name={nameValue} onSaved={invalidate} />
      <Input
        label="Full name"
        value={nameValue}
        onChangeText={(v) => { setNameError(undefined); setFullName(v); }}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={120}
        error={nameError}
      />
      <Controller control={control} name="headline" render={({ field, fieldState }) => (
        <Input label="Headline" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="bio" render={({ field, fieldState }) => (
        <Input label="About" value={field.value ?? ""} onChangeText={field.onChange} multiline error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="country_code" render={({ field, fieldState }) => (
        <CountrySelect label="Country" value={field.value ?? ""} onChange={field.onChange} error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="location" render={({ field, fieldState }) => (
        <Input label="City" value={field.value ?? ""} onChangeText={field.onChange} error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="phone" render={({ field, fieldState }) => (
        <PhoneInput label="Phone" value={field.value ?? ""} onChange={field.onChange} error={fieldState.error?.message} />
      )} />
    </StepShell>
  );
}

function ExperienceStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const { control, handleSubmit, reset, setValue, formState } = useForm<ExperienceInput>({
    resolver: zodResolver(experienceSchema) as Resolver<ExperienceInput>,
    defaultValues: { title: "", company: "", start_date: "", end_date: "", is_current: false, description: "" },
  });
  const isCurrent = useWatch({ control, name: "is_current" });

  const add = handleSubmit(async (v) => {
    if (!uid) return;
    const { error } = await supabase.from("work_experience").insert({
      profile_id: uid, title: formatJobTitle(v.title), company: v.company, start_date: v.start_date,
      end_date: v.is_current ? null : (v.end_date || null), is_current: v.is_current, description: v.description,
    });
    if (error) { Alert.alert(tr("Couldn't save"), errorText(error, tr)); return; }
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
          <RowActions onDelete={() => remove(e.id)} />
        </View>
      ))}
      <Display style={{ fontSize: 15, marginTop: 6 }}>Add an entry</Display>
      <Controller control={control} name="title" render={({ field, fieldState }) => (<Input label="Job title" value={field.value} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
      <Controller control={control} name="company" render={({ field, fieldState }) => (<Input label="Company" value={field.value} onChangeText={field.onChange} maxLength={120} error={fieldState.error?.message} />)} />
      <Controller control={control} name="start_date" render={({ field, fieldState }) => (<DateField mode="month" label="Start date" value={field.value ? field.value.slice(0, 7) : ""} onChange={(ym) => field.onChange(ym ? `${ym}-01` : "")} error={fieldState.error?.message} />)} />
      <Controller control={control} name="is_current" render={({ field }) => (<Checkbox label="I currently work here" value={!!field.value} onValueChange={(v) => { field.onChange(v); if (v) setValue("end_date", ""); }} />)} />
      {!isCurrent ? (
        <Controller control={control} name="end_date" render={({ field, fieldState }) => (<DateField mode="month" label="End date" optional value={field.value ? field.value.slice(0, 7) : ""} onChange={(ym) => field.onChange(ym ? `${ym}-01` : "")} error={fieldState.error?.message} />)} />
      ) : null}
      <Controller control={control} name="description" render={({ field, fieldState }) => (<Input label="What did you do there?" value={field.value ?? ""} onChangeText={field.onChange} multiline maxLength={2000} error={fieldState.error?.message} />)} />
      <Button label="Add experience" variant="secondary" loading={formState.isSubmitting} onPress={add} />
    </StepShell>
  );
}

function EducationStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { uid, data, invalidate } = profile;
  const { control, handleSubmit, reset, setValue, formState } = useForm<EducationInput>({
    resolver: zodResolver(educationSchema) as Resolver<EducationInput>,
    defaultValues: { institution: "", degree: "", field_of_study: "", start_year: null, end_year: null, grade_system: "", grade: "", description: "" },
  });
  const gradeSystem = useWatch({ control, name: "grade_system" });
  const grade = useWatch({ control, name: "grade" });

  const add = handleSubmit(async (v) => {
    if (!uid) return;
    const { error } = await supabase.from("education").insert({
      profile_id: uid, institution: v.institution, degree: v.degree, field_of_study: v.field_of_study,
      start_year: v.start_year, end_year: v.end_year, grade_system: v.grade_system || null, grade: v.grade || null, description: v.description,
    });
    if (error) { Alert.alert(tr("Couldn't save"), errorText(error, tr)); return; }
    reset({ institution: "", degree: "", field_of_study: "", start_year: null, end_year: null, grade_system: "", grade: "", description: "" });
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
          <RowActions onDelete={() => remove(e.id)} />
        </View>
      ))}
      <Display style={{ fontSize: 15, marginTop: 6 }}>Add an entry</Display>
      <Controller control={control} name="institution" render={({ field, fieldState }) => (<Input label="Institution" value={field.value} onChangeText={field.onChange} error={fieldState.error?.message} />)} />
      <Controller control={control} name="degree" render={({ field }) => (<Input label="Degree" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="field_of_study" render={({ field }) => (<Input label="Field of study" value={field.value ?? ""} onChangeText={field.onChange} />)} />
      <Controller control={control} name="end_year" render={({ field, fieldState }) => (<DateField mode="year" label="Graduation year" value={field.value ?? null} onChange={field.onChange} maxYear={new Date().getFullYear() + 10} optional error={fieldState.error?.message} />)} />
      <GradeField
        system={gradeSystem}
        grade={grade}
        onSystemChange={(s) => setValue("grade_system", s)}
        onGradeChange={(g) => setValue("grade", g, { shouldValidate: true })}
        error={formState.errors.grade?.message}
      />
      <Button label="Add education" variant="secondary" loading={formState.isSubmitting} onPress={add} />
    </StepShell>
  );
}

function SkillsStep({ profile, onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const i18n = useI18n();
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
        <Button label={i18n.t('Add "{skill}" as a custom skill', { skill: term.trim() })} variant="secondary" onPress={() => link(term)} />
      ) : null}
    </StepShell>
  );
}

/** Which step of this flow edits each CV section; details and links live on their own screens. */
const SECTION_STEP: Record<CvSection, number> = {
  about: 0,
  experience: 1,
  education: 2,
  skills: 3,
  details: 0,
  links: 0,
};

function ReviewStep({ profile, onNext, onBack, isFirst, isLast, onEditSection }: StepProps & { profile: Profile; onEditSection: (section: CvSection) => void }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  return (
    <StepShell onBack={onBack} onNext={onNext} isFirst={isFirst} isLast={isLast} nextLabel="Save CV">
      <Display style={{ fontSize: 18 }}>Review your CV</Display>
      <Text raw style={{ color: t.color.muted }}>
        {tr("This is how employers will see you. Tap Edit on any section to change it, then save.")}
      </Text>
      {profile.data ? <CvPreview data={profile.data} onEdit={onEditSection} /> : null}
    </StepShell>
  );
}

function CvStep({ onNext, onBack, isFirst, isLast }: StepProps & { profile: Profile }) {
  const t = useTheme();
  const router = useRouter();
  const { t: tr } = useI18n();
  const cvUpload = useCvUpload();

  return (
    <StepShell onBack={onBack} onNext={onNext} isFirst={isFirst} isLast={isLast}>
      <Display style={{ fontSize: 18 }}>CV / Résumé</Display>
      <Text raw style={{ color: t.color.muted }}>
        {cvUpload.hasCv ? tr("Your CV is uploaded. You can replace it anytime.") : tr("Upload your CV (PDF or Word, max 10 MB).")}
      </Text>
      <CvUploadField cv={cvUpload} />
      {cvUpload.hasCv ? (
        <Button label="Fill my profile from my CV" icon="ai" variant="secondary" size="sm" onPress={() => router.push("/(seeker)/cv-import")} />
      ) : null}
    </StepShell>
  );
}
