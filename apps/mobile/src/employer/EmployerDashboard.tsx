import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  AtsFunnelRow, Button, CardCarousel, ErrorState, Icon, SectionCard, SkeletonList,
  StatStrip, Text,
} from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useDashboardSummary } from "./useDashboardSummary";
import { useVacancySummary } from "./useVacancySummary";
import { useAtsFunnel } from "./useAtsFunnel";
import { PremiumModules } from "./PremiumModules";
import { CommandCenter } from "./CommandCenter";
import { useSubscription } from "../billing/useSubscription";
import { useQuickHireSettings } from "../lib/useAppSettings";

/**
 * The employer home surface (docs/specs/employer-mobile-app.md).
 *
 * The spec describes a single scrolling surface: a Welcome card with four stat
 * tiles, then one card per section, each with its own CTA. The left-edge
 * lifecycle rail from the web prototype is rendered as the per-card stage tag
 * rather than a floating rail — a 4px rail pinned to a phone's left edge
 * collides with the back-swipe gesture area.
 *
 * This is the content only, with no screen shell, so `app/(employer)/home.tsx`
 * can wrap it in its own header. It previously lived only at the standalone
 * `/(employer)/dashboard` route, which was `href: null` with nothing linking
 * to it — so the spec's core screen shipped invisible. That route is gone now
 * that Home renders this directly; the section cards, the CTAs and all three
 * data hooks are unchanged.
 */
export function EmployerDashboard() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();

  const { summary, isLoading, isError, refetch } = useDashboardSummary();
  const vacancies = useVacancySummary();
  const ats = useAtsFunnel();
  const rejectedCount = (ats.data ?? []).filter((a: { status: string }) => a.status === "rejected").length;
  const { plan, canPostJobs } = useSubscription();
  const quickHire = useQuickHireSettings();
  const showQuickHire = quickHire.enabled && !(quickHire.paidOnly && plan === "free");

  if (isLoading) return <SkeletonList count={4} />;
  if (isError) return <ErrorState onRetry={refetch} />;

  const metric = (label: string, value: number, tone: "ink" | "accent" | "danger" = "ink") => (
    <View key={label} style={{ flexGrow: 1, flexBasis: "22%", minWidth: 0 }}>
      <Text raw style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, fontFamily: t.font.family.display, color: value === 0 ? t.color.muted : t.color[tone] }}>
        {value}
      </Text>
      <Text raw numberOfLines={2} style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
        {i18n.t(label)}
      </Text>
    </View>
  );

  return (
    <>
      {/* Welcome — dashboard summary. One compact strip rather than a 2x2 grid
          of tiles: same four numbers, same taps, a quarter of the height, and a
          single quiet line on a day with nothing on it. */}
      <SectionCard accentIcon label="Today at a glance" icon="chart">
        <StatStrip
          quietLabel="Nothing new today — no open roles, applications, offers or interviews yet."
          items={[
            {
              label: "Live jobs", value: summary.openPositions, icon: "briefcase",
              onPress: () => router.push("/(employer)/jobs"),
            },
            {
              label: "New this week", value: summary.newApplications, icon: "people", tone: "primary",
              onPress: () => router.push("/(employer)/ats"),
            },
            {
              label: "Offers out", value: summary.offersPending, icon: "doc", tone: "accent",
              onPress: () => router.push({ pathname: "/(employer)/ats", params: { stage: "offer" } }),
            },
            {
              label: "Interviews this week", value: summary.interviewsThisWeek, icon: "calendar", tone: "success",
              onPress: () => router.push("/(employer)/interviews"),
            },
          ]}
        />
      </SectionCard>

      {/* Section 1 — Talent Search */}
      <SectionCard label="Talent search" icon="search">
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: t.spacing.sm }}>
          Search verified talent across the Gulf, Syria and international markets.
        </Text>
        <Button label="Search now" icon="search" onPress={() => router.push("/(employer)/find-candidates")} />
        {/* Two secondary tools side by side instead of two full-width bars. */}
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
          {showQuickHire ? (
            <View style={{ flex: 1 }}>
              <Button label="Quick Hire" icon="ai" variant="secondary" size="sm" onPress={() => router.push("/(employer)/quick-hire")} />
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button label="Saved & Folders" icon="folder" variant="secondary" size="sm" onPress={() => router.push("/(employer)/folders")} />
          </View>
        </View>
      </SectionCard>

      {/* Section 2 — Vacancy Management. Absent entirely on a plan that cannot
          post: a card whose every number is 0 and whose CTA leads to a refusal
          is worse than no card. */}
      {canPostJobs ? (
      <SectionCard label="Vacancy management" icon="briefcase" action="Manage jobs" onAction={() => router.push("/(employer)/jobs")}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
          {metric("Active jobs", vacancies.summary.active)}
          {metric("Draft jobs", vacancies.summary.draft)}
          {/* Orange only when something is actually about to expire. */}
          {metric("Expiring", vacancies.summary.expiring, vacancies.summary.expiring > 0 ? "accent" : "ink")}
          {metric("Closed", vacancies.summary.closed)}
        </View>
      </SectionCard>
      ) : null}

      {/* Section 3 — ATS */}
      <SectionCard label="Applicant tracking" icon="people" action="Open ATS" onAction={() => router.push("/(employer)/ats")}>
        {/* Five zeros say nothing. Until the first application arrives, say what
            will appear here and offer the step that gets there. */}
        {ats.total === 0 && !ats.isLoading ? (
          <View style={{ gap: t.spacing.sm }}>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
              {"No applicants yet. When candidates apply, you'll follow them here from applied to hired."}
            </Text>
            {canPostJobs ? (
              <Button label="Post a job" icon="add" variant="secondary" size="sm" onPress={() => router.push("/(employer)/post-job")} />
            ) : null}
          </View>
        ) : (
          <View style={{ gap: t.spacing.sm }}>
            {/* What the five boxes add up to, so the numbers never look arbitrary:
                rejected candidates leave the funnel, so they are named here. */}
            {/* Each box is how many applicants are at that stage right now (not
                how many ever passed through it), so the boxes plus the
                not-progressed note add up to every application received. */}
            <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
              {i18n.t("Where your {count} applicants are now", { count: ats.total + rejectedCount })}
            </Text>
            <AtsFunnelRow
              funnel={ats.funnel}
              onSelect={(stage) => router.push({ pathname: "/(employer)/ats", params: { stage } })}
            />
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between" }}>
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
                {i18n.t("Tap a stage to see who is there.")}
              </Text>
              {rejectedCount > 0 ? (
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
                  {i18n.t("+ {count} not progressed", { count: rejectedCount })}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </SectionCard>

      {/* Section 4 — AI Recruiter Assistant */}
      <SectionCard label="TalentSouq AI" icon="ai" action="Ask AI" onAction={() => router.push("/(employer)/matches")}>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          Candidate matching and ranking, powered by your job descriptions.
        </Text>
      </SectionCard>

      {/* Section 5 — Interview Center */}
      <SectionCard label="Interview center" icon="calendar" action="View calendar" onAction={() => router.push("/(employer)/interviews")}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.xs }}>
          <Icon name="clock" size={t.icon.xs} color={t.color.muted} />
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {summary.interviewsThisWeek === 0
              ? i18n.t("Nothing scheduled this week")
              : i18n.t("{count} scheduled this week", { count: summary.interviewsThisWeek })}
          </Text>
        </View>
      </SectionCard>

      {/* Sections 6-8 — the supporting surfaces. Full-width and stacked, these
          three pushed everything below them off the bottom of a phone; on a
          rail they cost one screen between them. */}
      <CardCarousel label="Your workspace">
        {/* First on the rail: the whole app's actions in one grid, so nothing
            is more than two taps away even when the section card that owns it
            is three screens down. */}
        <CommandCenter />

        {/* Assessment center is provider-agnostic: the app records the
            assessment and hands the candidate to whatever URL the chosen
            provider gives, so no vendor is baked in. */}
        <SectionCard label="Assessment center" icon="clipboard" action="Open" onAction={() => router.push("/(employer)/assessments")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Psychometric, technical, English, and video screening.
          </Text>
        </SectionCard>

        <SectionCard label="Employer branding" icon="company" action="Open" onAction={() => router.push("/(employer)/branding")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Your career page, employee stories, and videos.
          </Text>
        </SectionCard>

        <SectionCard label="Subscription & credits" icon="premium" action="Open" onAction={() => router.push("/(employer)/credits")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Job, CV search, AI, and assessment credit balances.
          </Text>
        </SectionCard>
      </CardCarousel>

      {/* Section 9 — Account Settings */}
      <SectionCard label="Account" icon="settings" action="Manage account" onAction={() => router.push("/(employer)/profile")}>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          Company profile, billing, security, and notifications.
        </Text>
      </SectionCard>

      <PremiumModules plan={plan} />
    </>
  );
}
