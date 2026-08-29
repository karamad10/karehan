import { RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  AtsFunnelRow, Button, ErrorState, Icon, PageTitle, SectionCard, SkeletonList,
  StatTile, StatTileRow, Text,
} from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useDashboardSummary } from "../../src/employer/useDashboardSummary";
import { useVacancySummary } from "../../src/employer/useVacancySummary";
import { useAtsFunnel } from "../../src/employer/useAtsFunnel";
import { PremiumModules } from "../../src/employer/PremiumModules";
import { useSubscription } from "../../src/billing/useSubscription";

/**
 * Employer home / dashboard (docs/specs/employer-mobile-app.md).
 *
 * The spec describes a single scrolling surface: a time-of-day Welcome card
 * with four stat tiles, then one card per section, each with its own CTA. The
 * left-edge lifecycle rail from the web prototype is rendered here as the
 * per-card `eyebrow`/label stage tag rather than a floating rail — a 4px rail
 * pinned to a phone's left edge collides with the back-swipe gesture area.
 */
export default function Dashboard() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();

  const { summary, greeting, isLoading, isError, isRefetching, refetch } = useDashboardSummary();
  const vacancies = useVacancySummary();
  const ats = useAtsFunnel();
  const { plan } = useSubscription();

  if (isLoading) {
    return (
      <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
        <View style={{ padding: t.spacing.md }}><SkeletonList count={4} /></View>
      </SafeAreaView>
    );
  }
  if (isError) {
    return (
      <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
        <View style={{ padding: t.spacing.md }}><ErrorState onRetry={refetch} /></View>
      </SafeAreaView>
    );
  }

  const metric = (label: string, value: number, tone: "ink" | "accent" | "danger" = "ink") => (
    <View key={label} style={{ flexGrow: 1, flexBasis: "22%", minWidth: 0 }}>
      <Text raw style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, fontFamily: t.font.family.display, color: t.color[tone] }}>
        {value}
      </Text>
      <Text raw numberOfLines={2} style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
        {i18n.t(label)}
      </Text>
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle
          title={`Good ${greeting.toLowerCase()}`}
          eyebrow="Welcome"
          right={<NotificationBellButton to="/(employer)/notifications" />}
        />

        {/* Welcome — dashboard summary card */}
        <SectionCard label="Today at a glance" icon="chart">
          <StatTileRow>
            <StatTile
              label="Open positions" value={summary.openPositions} icon="briefcase"
              onPress={() => router.push("/(employer)/jobs")}
            />
            <StatTile
              label="New applications" value={summary.newApplications} icon="people" tone="primary"
              onPress={() => router.push("/(employer)/ats")}
            />
            <StatTile
              label="Offers pending" value={summary.offersPending} icon="doc" tone="accent"
              onPress={() => router.push({ pathname: "/(employer)/ats", params: { stage: "offer" } })}
            />
            <StatTile
              label="Interviews this week" value={summary.interviewsThisWeek} icon="calendar" tone="success"
              onPress={() => router.push("/(employer)/interviews")}
            />
          </StatTileRow>
        </SectionCard>

        {/* Section 1 — Talent Search */}
        <SectionCard label="01 · Find — Talent search" icon="search">
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: t.spacing.sm }}>
            Search verified talent across the GCC and international markets.
          </Text>
          <Button label="Search now" icon="search" onPress={() => router.push("/(employer)/find-candidates")} />
          <Button label="Saved searches & CV folders" icon="folder" variant="secondary" onPress={() => router.push("/(employer)/folders")} />
        </SectionCard>

        {/* Section 2 — Vacancy Management */}
        <SectionCard label="01 · Find — Vacancy management" icon="briefcase" action="Manage jobs" onAction={() => router.push("/(employer)/jobs")}>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
            {metric("Active jobs", vacancies.summary.active)}
            {metric("Draft jobs", vacancies.summary.draft)}
            {metric("Expiring", vacancies.summary.expiring, "accent")}
            {metric("Closed", vacancies.summary.closed)}
          </View>
        </SectionCard>

        {/* Section 3 — ATS */}
        <SectionCard label="04 · Hire — Applicant tracking" icon="people" action="Open ATS" onAction={() => router.push("/(employer)/ats")}>
          <AtsFunnelRow
            funnel={ats.funnel}
            onSelect={(stage) => router.push({ pathname: "/(employer)/ats", params: { stage } })}
          />
        </SectionCard>

        {/* Section 4 — AI Recruiter Assistant */}
        <SectionCard label="Cross-stage — TalentSouq AI" icon="ai" action="Ask AI" onAction={() => router.push("/(employer)/matches")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Candidate matching and ranking, powered by your job descriptions.
          </Text>
        </SectionCard>

        {/* Section 5 — Interview Center */}
        <SectionCard label="03 · Interview — Interview center" icon="calendar" action="View calendar" onAction={() => router.push("/(employer)/interviews")}>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 6 }}>
            <Icon name="clock" size={13} color={t.color.muted} />
            <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
              {summary.interviewsThisWeek === 0
                ? i18n.t("Nothing scheduled this week")
                : `${summary.interviewsThisWeek} ${i18n.t("scheduled this week")}`}
            </Text>
          </View>
        </SectionCard>

        {/* Section 6 — Assessment Center. Provider-agnostic: the app records
            the assessment and hands the candidate to whatever URL the chosen
            provider gives, so no vendor is baked in. */}
        <SectionCard label="02 · Assess — Assessment center" icon="clipboard" action="Launch assessment" onAction={() => router.push("/(employer)/assessments")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Psychometric, technical, English, and video screening.
          </Text>
        </SectionCard>

        {/* Section 7 — Employer Branding */}
        <SectionCard label="01 · Find — Employer branding" icon="company" action="Manage profile" onAction={() => router.push("/(employer)/branding")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Your career page, employee stories, and videos.
          </Text>
        </SectionCard>

        {/* Section 8 — Subscription & Credits */}
        <SectionCard label="07 · Intelligence — Subscription & credits" icon="premium" action="View" onAction={() => router.push("/(employer)/credits")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Job, CV search, AI, and assessment credit balances.
          </Text>
        </SectionCard>

        {/* Section 9 — Account Settings */}
        <SectionCard label="Account" icon="settings" action="Manage account" onAction={() => router.push("/(employer)/profile")}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            Company profile, billing, security, and notifications.
          </Text>
        </SectionCard>

        <PremiumModules plan={plan} />
      </ScrollView>
    </SafeAreaView>
  );
}
