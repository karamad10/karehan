import { type ReactNode, useEffect, useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Display, Text, Input, PillPicker, Button, Chip, KeyboardFormScrollView, IconButton, CityCountryField, SearchSelectModal } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { SetupProgress } from "./SetupProgress";
import { useMatchIntent } from "./useMatchIntent";
import { useSeekerProfile } from "./useSeekerProfile";
import {
  EXPERIENCE_LEVELS, EXPERIENCE_LEVEL_LABELS, LOCATION_MODES, LOCATION_MODE_LABELS,
  formatHeadline, formatLocation, inferSeniority, COUNTRY_BY_CODE,
  type MatchAnswers, type MatchAudience,
} from "@talentsouq/shared";

const seniorityOptions = EXPERIENCE_LEVELS.map((v) => ({ value: v, label: EXPERIENCE_LEVEL_LABELS[v] }));
const modeOptions = LOCATION_MODES.map((v) => ({ value: v, label: LOCATION_MODE_LABELS[v] }));

const STEPS = [
  { key: "role", label: "Role" },
  { key: "level", label: "Level" },
  { key: "where", label: "Location" },
  { key: "skills", label: "Skills" },
  { key: "about", label: "About" },
];

// Quick-add suggestions on the skills step (tap to add, no typing). Only the
// top 4 render as chips; the rest live in the searchable picker (bug list #8).
const COMMON_SKILLS = [
  "Communication", "Leadership", "Teamwork", "Problem-solving", "Project management",
  "Customer service", "Data analysis", "TypeScript", "React", "Python", "SQL",
  "Sales", "Marketing", "Design", "Excel", "English", "Arabic", "JavaScript",
  "Negotiation", "Time management", "Public speaking", "Accounting", "Logistics",
  "Recruiting", "Nursing", "Teaching", "Legal writing", "Figma", "Node.js",
  "React Native", "AWS", "Docker", "SEO", "Content writing", "Video editing",
  "Adobe Photoshop", "Budgeting", "Forecasting", "Supply chain", "Quality assurance",
];

// Vertical scroll body + Back/Continue→Finish footer, mirroring the profile
// wizard's StepShell.
function StepShell({ children, onBack, onNext, isFirst, isLast, loading }: {
  children: ReactNode; onBack: () => void; onNext: () => void; isFirst: boolean; isLast: boolean; loading?: boolean;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <View style={{ flex: 1 }}>
      <KeyboardFormScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}>
        {children}
      </KeyboardFormScrollView>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.sm, padding: t.spacing.md, borderTopWidth: 1, borderTopColor: t.color.line, backgroundColor: t.color.paper }}>
        {!isFirst ? (
          <View style={{ flex: 1 }}><Button label="Back" variant="secondary" onPress={onBack} /></View>
        ) : null}
        <View style={{ flex: 2 }}>
          <Button label={isLast ? "Finish" : "Continue"} icon={isLast ? "premium" : undefined} loading={loading} onPress={onNext} />
        </View>
      </View>
    </View>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  return (
    <View style={{ gap: 4, marginBottom: t.spacing.xs }}>
      <Display raw style={{ fontSize: 22 }}>{tr(title)}</Display>
      {subtitle ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{tr(subtitle)}</Text> : null}
    </View>
  );
}

// The guided companion questionnaire as a sequential, multi-step wizard (same
// shape as profile-setup). Finish saves; you can reopen it to edit later.
export function CompanionSetupScreen({ audience }: { audience: MatchAudience }) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { data, save } = useMatchIntent(audience);
  const seeker = audience === "seeker";
  const a = data?.answers;

  const [role, setRole] = useState(a?.role ?? "");
  const [seniority, setSeniority] = useState<string | undefined>(a?.seniority?.[0]);
  const [locations, setLocations] = useState(a?.locations ?? "");
  const [mode, setMode] = useState<string | undefined>(a?.locationModes?.[0]);
  const [skills, setSkills] = useState((a?.skills ?? []).join(", "));
  const [priorities, setPriorities] = useState(a?.priorities ?? "");
  const [achievements, setAchievements] = useState(a?.achievements ?? "");
  const [salary, setSalary] = useState(a?.salaryMin ? String(a.salaryMin) : "");

  // A seeker's first run starts from their own profile — current title, the
  // level it implies, their city and their real skills — instead of a blank
  // form with generic skills to tap. Testers typed a role from memory and
  // picked "Teamwork" and "Problem-solving", and TalentAI matched on that.
  const profile = useSeekerProfile();
  // Filled once, during render when the profile first arrives (React's
  // "adjust state on a prop change" pattern), not in an effect.
  const [prefilled, setPrefilled] = useState(false);
  if (seeker && !prefilled && profile.data && !a?.role) {
    setPrefilled(true);
    const p = profile.data;
    const title = p.experience.find((e: any) => e.is_current)?.title ?? p.experience[0]?.title ?? p.seeker?.headline ?? "";
    if (title && !role) setRole(formatHeadline(title));
    const level = inferSeniority(title) ?? inferSeniority(p.seeker?.headline);
    if (level && !seniority) setSeniority(level);
    const country = p.seeker?.country_code ? COUNTRY_BY_CODE[p.seeker.country_code]?.en : null;
    const place = formatLocation([p.seeker?.location, country].filter(Boolean).join(", "));
    if (place && !locations) setLocations(place);
    const own = p.skills.map((sk) => sk.name).filter((n): n is string => !!n);
    if (own.length && !skills) setSkills(own.slice(0, 12).join(", "));
  }
  const profileSkills = seeker ? profile.data?.skills.map((sk) => sk.name).filter((n): n is string => !!n) ?? [] : [];

  const [skillsPickerOpen, setSkillsPickerOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width]);

  const done = [
    !!role.trim(),
    !!seniority,
    !!locations.trim() || !!mode,
    skills.split(",").map((s) => s.trim()).filter(Boolean).length > 0,
    !!priorities.trim() || !!achievements.trim(),
  ];
  const leftCount = done.filter((d) => !d).length;

  const finish = () => {
    const answers: MatchAnswers = {
      role: role.trim() || undefined,
      seniority: seniority ? [seniority as (typeof EXPERIENCE_LEVELS)[number]] : [],
      locations: locations.trim() || undefined,
      locationModes: mode ? [mode as (typeof LOCATION_MODES)[number]] : [],
      skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
      priorities: priorities.trim() || undefined,
      achievements: seeker ? achievements.trim() || undefined : undefined,
      salaryMin: salary ? Number(salary.replace(/\D/g, "")) || null : null,
    };
    save.mutate(answers, { onSuccess: () => router.back() });
  };

  // Skills as tappable chips (add/remove) backed by the comma string.
  const selectedSkills = skills.split(",").map((s) => s.trim()).filter(Boolean);
  const hasSkill = (s: string) => selectedSkills.some((x) => x.toLowerCase() === s.toLowerCase());
  const addSkill = (s: string) => { if (!hasSkill(s)) setSkills([...selectedSkills, s].join(", ")); };
  const removeSkill = (s: string) => setSkills(selectedSkills.filter((x) => x !== s).join(", "));
  // The seeker's own profile skills come first, then the generic list.
  const suggestions = [...profileSkills, ...COMMON_SKILLS].filter((s, i, all) => !hasSkill(s) && all.indexOf(s) === i).slice(0, 6);
  const skillOptions = [...new Set([...profileSkills, ...COMMON_SKILLS])].map((s) => ({ value: s, label: s }));

  const goTo = (i: number) => setIndex(Math.max(0, Math.min(STEPS.length - 1, i)));
  const next = () => (index >= STEPS.length - 1 ? finish() : goTo(index + 1));
  const back = () => (index <= 0 ? router.back() : goTo(index - 1));
  const shell = { onBack: back, onNext: next, isFirst: index === 0, isLast: index === STEPS.length - 1, loading: save.isPending };

  const pages = [
    <StepShell key="role" {...shell}>
      <StepTitle title={seeker ? "What role are you after?" : "Who are you hiring?"} subtitle="This anchors your matches." />
      <Input label="Role" value={role} onChangeText={setRole} placeholder={seeker ? "e.g. Senior Software Developer" : "e.g. React Native Engineer"} autoCapitalize="sentences" />
      {seeker && role && profile.data?.seeker?.headline ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{tr("Filled in from your profile. Change it if you're after something different.")}</Text>
      ) : null}
    </StepShell>,
    <StepShell key="level" {...shell}>
      <StepTitle title="What level?" subtitle="Pick the closest seniority." />
      <PillPicker options={seniorityOptions} selected={seniority} onSelect={setSeniority} />
    </StepShell>,
    <StepShell key="where" {...shell}>
      <StepTitle title="Where?" subtitle="City or region, and how you want to work." />
      <CityCountryField value={locations} onChange={setLocations} />
      <PillPicker label={tr("Work style")} options={modeOptions} selected={mode} onSelect={setMode} />
    </StepShell>,
    <StepShell key="skills" {...shell}>
      <StepTitle title="Your key skills" subtitle="Tap to add — or type your own." />
      {selectedSkills.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {selectedSkills.map((s) => (
            <Chip key={s} label={s} onRemove={() => removeSkill(s)} />
          ))}
        </View>
      ) : null}
      {suggestions.length ? (
        <View style={{ gap: 6 }}>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{tr(suggestions.some((s) => profileSkills.includes(s)) ? "From your profile" : "Top matching")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {suggestions.map((s) => (
              <Chip key={s} label={`+ ${s}`} selected={false} onPress={() => addSkill(s)} />
            ))}
          </View>
        </View>
      ) : null}
      <Button label="Search all skills" icon="search" variant="secondary" onPress={() => setSkillsPickerOpen(true)} />
      <Input label="Add your own" value={skills} onChangeText={setSkills} placeholder="e.g. TypeScript, communication, leadership" autoCapitalize="none" />
      <SearchSelectModal
        visible={skillsPickerOpen}
        onClose={() => setSkillsPickerOpen(false)}
        title={tr("Your key skills")}
        options={skillOptions}
        selected={selectedSkills}
        onToggle={(v) => (hasSkill(v) ? removeSkill(v) : addSkill(v))}
        searchPlaceholder="Search skills"
      />
    </StepShell>,
    <StepShell key="about" {...shell}>
      <StepTitle title={seeker ? "A little more" : "What matters"} subtitle={seeker ? "Helps matching and your CV." : "What makes a strong candidate."} />
      <Input label={seeker ? "What matters to you?" : "What matters in this hire?"} value={priorities} onChangeText={setPriorities} placeholder="e.g. collaborative team, growth" multiline autoCapitalize="sentences" />
      {seeker ? (
        <Input label="A highlight or achievement (helps your CV)" value={achievements} onChangeText={setAchievements} placeholder="e.g. Led a 6-person team; cut release time 40%" multiline autoCapitalize="sentences" />
      ) : null}
      <Input label={seeker ? "Minimum salary (optional)" : "Budget (optional)"} value={salary} onChangeText={setSalary} placeholder="e.g. 250000" keyboardType="number-pad" />
    </StepShell>,
  ];

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <View style={{ paddingHorizontal: t.spacing.md, paddingTop: t.spacing.sm, gap: t.spacing.md }}>
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
          <Display raw style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg }}>{tr("AI job companion")}</Display>
          <IconButton icon="close" label="Close" onPress={() => router.back()} />
        </View>
        <SetupProgress steps={STEPS} index={index} onJump={goTo} done={done} leftCount={leftCount} />
      </View>
      <ScrollView ref={scrollRef} horizontal pagingEnabled scrollEnabled={false} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {pages.map((page, i) => (
          <View key={STEPS[i].key} style={{ width }}>{page}</View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
