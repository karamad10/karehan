import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { VISA_STATUS_LABELS } from "@talentsouq/shared";
import {
  Avatar, Button, Chip, EmptyState, FormNotice, Input, PageTitle, Screen, SearchSelectModal, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useQuickHireSettings } from "../../src/lib/useAppSettings";
import { useSubscription } from "../../src/billing/useSubscription";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { inAppPurchases } from "../../src/billing/purchases";
import { useCandidateActions } from "../../src/employer/useCandidateActions";
import { MatchError, quickHireSearch, type QuickHireAnswers, type QuickHireResponse, type Seniority, type VisaAnswer } from "../../src/match/api";
import { ReasonLine, ScoreBadge, SkillFit } from "../../src/match/MatchParts";

const SENIORITY: { value: Seniority; label: string }[] = [
  { value: "entry", label: "Junior" },
  { value: "mid", label: "Mid" },
  { value: "senior", label: "Senior" },
  { value: "executive", label: "Lead" },
];

const VISA: { value: VisaAnswer; label: string }[] = [
  { value: "own_visa", label: "Own visa only" },
  { value: "transferable", label: "Own or transferable" },
  { value: "any", label: "We sponsor" },
];

function errorCopy(code: string): { title: string; body: string } {
  switch (code) {
    case "role_required": return { title: "Add a role", body: "Type the role you're hiring for, or start from one of your jobs." };
    case "no_credits": return { title: "CV searches used up", body: "You've used every CV search in your plan for this period." };
    case "paid_only": return { title: "Quick Hire is on paid plans", body: "Your plan doesn't include Quick Hire." };
    case "not_allowed": return { title: "Not available for your role", body: "Ask your company's owner or an admin for access." };
    case "disabled": return { title: "Quick Hire is switched off", body: "Please try again later." };
    default: return { title: "Something went wrong", body: "Please try again." };
  }
}

const toNumber = (s: string): number | null => {
  const n = Number(s.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export default function QuickHireScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const settings = useQuickHireSettings();
  const { plan } = useSubscription();
  const { data: jobs } = useEmployerJobs();
  const actions = useCandidateActions();

  const activeJobs = ((jobs ?? []) as any[]).filter((j) => j.status === "active");
  const [jobId, setJobId] = useState<string | null>(null);
  const [role, setRole] = useState("");
  const [seniority, setSeniority] = useState<Seniority | null>(null);
  const [visa, setVisa] = useState<VisaAnswer>("any");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [result, setResult] = useState<QuickHireResponse | null>(null);

  const search = useMutation({
    mutationFn: (answers: QuickHireAnswers) => quickHireSearch(answers),
    onSuccess: setResult,
  });

  /** Starting from a job fills all four answers; each can still be changed. */
  const startFrom = (id: string | null) => {
    setJobId(id);
    const j = activeJobs.find((x) => x.id === id);
    if (!j) return;
    setRole(j.title ?? "");
    setSeniority((j.experience_level as Seniority | null) ?? null);
    setSalaryMin(j.salary_min ? String(j.salary_min) : "");
    setSalaryMax(j.salary_max ? String(j.salary_max) : "");
  };

  const run = () =>
    search.mutate({
      role: role.trim(),
      seniority,
      visa,
      salaryMin: toNumber(salaryMin),
      salaryMax: toNumber(salaryMax),
      currency: activeJobs.find((x) => x.id === jobId)?.salary_currency ?? "AED",
      jobId,
    });

  if (settings.loading) return <Screen><SkeletonList count={3} /></Screen>;
  if (!settings.enabled) {
    return <Screen><EmptyState icon="ai" title="Quick Hire isn't available yet" body="We'll let you know when it's ready." /></Screen>;
  }
  if (settings.paidOnly && plan === "free") {
    return (
      <Screen>
        <EmptyState icon="premium" title="Quick Hire is on paid plans" body="Your plan doesn't include Quick Hire." />
        {inAppPurchases() ? <Button label="See plans" onPress={() => router.push("/(employer)/billing")} /> : null}
      </Screen>
    );
  }

  const failure = search.error ? errorCopy(search.error instanceof MatchError ? search.error.code : "server_error") : null;
  const inviteJob = jobId ?? activeJobs[0]?.id;
  const row = i18n.isRTL ? "row-reverse" : "row";

  return (
    <Screen scroll>
      <PageTitle title="Quick Hire" eyebrow="TalentAI" />
      <Text style={{ color: t.color.muted, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>
        Four answers, and we rank every candidate on TalentSouq against them.
      </Text>

      <SectionCard label="Who are you hiring?" icon="search">
        {activeJobs.length ? (
          <>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Start from one of your jobs (optional)</Text>
            <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.xs }}>
              {activeJobs.slice(0, 8).map((j) => (
                <Chip key={j.id} label={j.title} selected={jobId === j.id} onPress={() => startFrom(jobId === j.id ? null : j.id)} />
              ))}
            </View>
          </>
        ) : null}
        <Input label="Role" value={role} onChangeText={setRole} placeholder="e.g. Financial Accountant" />
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Seniority</Text>
        <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.xs }}>
          {SENIORITY.map((s) => (
            <Chip key={s.value} label={i18n.t(s.label)} selected={seniority === s.value} onPress={() => setSeniority(seniority === s.value ? null : s.value)} />
          ))}
        </View>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Visa</Text>
        <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.xs }}>
          {VISA.map((v) => (
            <Chip key={v.value} label={i18n.t(v.label)} selected={visa === v.value} onPress={() => setVisa(v.value)} />
          ))}
        </View>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Monthly salary (AED)</Text>
        <View style={{ flexDirection: row, gap: t.spacing.sm }}>
          <View style={{ flex: 1 }}><Input label="From" value={salaryMin} onChangeText={setSalaryMin} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Input label="To" value={salaryMax} onChangeText={setSalaryMax} keyboardType="number-pad" /></View>
        </View>
        <Button label="Find candidates" icon="search" loading={search.isPending} onPress={run} />
        <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>Each search uses one CV search credit.</Text>
      </SectionCard>

      {failure ? <FormNotice tone="warning" title={failure.title} message={failure.body} /> : null}
      {search.isPending ? <SkeletonList count={3} /> : null}

      {result && !search.isPending ? (
        result.results.length === 0 ? (
          <EmptyState icon="people" title="No candidates found" body="Try a broader role or a wider salary range." />
        ) : (
          <>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
              {i18n.t("{count} candidates, best match first", { count: result.results.length })}
            </Text>
            {result.target.skills.length ? (
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
                {i18n.t("Matching on: {skills}", { skills: result.target.skills.join(", ") })}
              </Text>
            ) : null}
            {result.results.map(({ candidate: c, ...m }) => {
              const invited = actions.isInvited(inviteJob, c.id);
              const unlocked = actions.unlocks.isUnlocked(c.id);
              const busy = !!actions.pending;
              return (
                <View key={c.id} style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md, gap: 10 }}>
                  <View style={{ flexDirection: row, alignItems: "center", gap: 12 }}>
                    <Avatar uri={c.avatarUrl} monogram={(c.name[0] ?? "C").toUpperCase()} size={44} />
                    <View style={{ flex: 1 }}>
                      <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }}>{c.name}</Text>
                      {c.headline ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }} numberOfLines={1}>{c.headline}</Text> : null}
                      <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }} numberOfLines={1}>
                        {[c.location, c.years !== null ? i18n.t("{years}y exp", { years: c.years }) : null, c.visaStatus ? i18n.t(VISA_STATUS_LABELS[c.visaStatus]) : null].filter(Boolean).join(" · ")}
                      </Text>
                    </View>
                    <ScoreBadge score={m.score} />
                  </View>
                  <ReasonLine parts={m.reasonParts} />
                  <SkillFit matched={m.matchedSkills} missing={m.missingSkills} />
                  <View style={{ flexDirection: row, gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Button label={unlocked ? "View profile" : "Unlock profile"} icon={unlocked ? "person" : "lock"} size="sm" loading={actions.unlocks.unlockingId === c.id} disabled={busy} onPress={() => actions.openProfile(c)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button label={c.hasCv ? "View CV" : "No CV"} icon="doc" size="sm" variant="secondary" loading={actions.pending?.type === "cv" && actions.pending.seekerId === c.id} disabled={!c.hasCv || busy} onPress={() => actions.openCv(c)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button label="Add to folder" icon="folder" size="sm" variant="secondary" loading={actions.pending?.type === "folder" && actions.pending.seekerId === c.id} disabled={busy} onPress={() => actions.chooseFolder(c)} />
                    </View>
                  </View>
                  <Button label={invited ? "Invited" : "Invite to apply"} icon="send" size="sm" variant={invited ? "secondary" : "primary"} loading={actions.pending?.type === "invite" && actions.pending.seekerId === c.id} disabled={invited || busy} onPress={() => !invited && actions.invite(c, inviteJob)} />
                  {actions.cvProblem?.seekerId === c.id ? (
                    <FormNotice tone="warning" title={i18n.t("Couldn't open the CV")} message={actions.cvProblem.message} />
                  ) : null}
                </View>
              );
            })}
          </>
        )
      ) : null}

      <SearchSelectModal
        visible={!!actions.folderCandidate}
        onClose={actions.closeFolderPicker}
        title="Add to CV folder"
        options={actions.folders.folders.map((f) => ({ value: f.id, label: `${f.name} · ${f.count}` }))}
        onSelect={(folderId) => { void actions.addToFolder(folderId); }}
        searchPlaceholder="Search folders"
      />
    </Screen>
  );
}
