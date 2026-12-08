import { useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { employmentTypeLabel, formatJobTitle, formatLocation, isExpired, isVisibleToSeekers, locationModeLabel } from "@talentsouq/shared";
import { formatSalary } from "../../src/ui/JobCard";
import {
  Screen, PageTitle, Text, Button, Badge, Card, Chip, EmptyState, ErrorState, Icon,
  SectionCard, Sheet, SkeletonList, type SheetAction,
} from "../../src/ui";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { useTheme } from "../../src/theme/useTheme";
import { useVacancySummary, EXPIRING_WINDOW_DAYS } from "../../src/employer/useVacancySummary";
import { useI18n } from "../../src/i18n/useI18n";
import { formatDate } from "../../src/lib/formatDate";

type Filter = "all" | "active" | "draft" | "closed";

/** Which bucket a listing falls in — the same rules the summary counts by. */
function bucketOf(j: any): Exclude<Filter, "all"> {
  if (j.status === "draft") return "draft";
  if (j.status === "closed") return "closed";
  return "active";
}

export default function MyJobs() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { data, summary, isLoading, isError, isRefetching, refetch, setStatus, duplicateJob } = useVacancySummary();
  const [filter, setFilter] = useState<Filter>("all");
  const [menuFor, setMenuFor] = useState<any | null>(null);
  const row = i18n.isRTL ? "row-reverse" : "row";

  const changeStatus = (id: string, status: "draft" | "active" | "paused" | "closed") => {
    setStatus(id, status).catch(() => Alert.alert(i18n.t("Couldn't update the job"), i18n.t("Please try again.")));
  };
  const duplicate = (id: string) => {
    duplicateJob(id, i18n.t("(copy)"))
      .then(() => Alert.alert(i18n.t("Duplicated"), i18n.t("The copy was saved as a draft.")))
      .catch(() => Alert.alert(i18n.t("Couldn't duplicate the job"), i18n.t("Please try again.")));
  };

  const jobs = useMemo(() => (data ?? []) as any[], [data]);
  const visible = useMemo(
    () => (filter === "all" ? jobs : jobs.filter((j) => bucketOf(j) === filter)),
    [jobs, filter],
  );

  if (isLoading) return <Screen><SkeletonList count={3} /></Screen>;
  if (isError) return <Screen><ErrorState onRetry={refetch} /></Screen>;

  // Vacancy Management metric row (spec Section 2). "Expiring" uses the accent
  // colour per the spec's implementation note.
  const metrics: { label: string; value: number; tone: "ink" | "accent" }[] = [
    { label: "Active jobs", value: summary.active, tone: "ink" },
    { label: "Draft jobs", value: summary.draft, tone: "ink" },
    // Orange only when something is about to expire.
    { label: "Expiring jobs", value: summary.expiring, tone: summary.expiring > 0 ? "accent" : "ink" },
    { label: "Closed jobs", value: summary.closed, tone: "ink" },
  ];

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: "All", count: jobs.length },
    { value: "active", label: "Active", count: summary.active + summary.expiring },
    { value: "draft", label: "Drafts", count: summary.draft },
    { value: "closed", label: "Closed", count: summary.closed },
  ];

  /**
   * The secondary actions, behind one button.
   *
   * They used to be five bare text links wrapped across two rows inside every
   * card, each about 18pt tall with no box — "Close" (which unpublishes the
   * listing) sat a few pixels from "Duplicate". Now the two things an employer
   * does constantly are real buttons on the card, and the lifecycle actions
   * live in a sheet where each one is a 52pt row with its own icon.
   */
  const menuActions = (j: any): SheetAction[] => {
    const out: SheetAction[] = [];
    if (j.status === "draft") {
      out.push({ label: "Publish", icon: "play", onPress: () => changeStatus(j.id, "active") });
    } else if (j.status !== "closed") {
      out.push(j.status === "paused"
        ? { label: "Resume", icon: "play", onPress: () => changeStatus(j.id, "active") }
        : { label: "Pause", icon: "pause", onPress: () => changeStatus(j.id, "paused") });
    }
    out.push({ label: "Duplicate", icon: "copy", onPress: () => duplicate(j.id) });
    if (j.status !== "closed") {
      out.push({ label: "Close listing", icon: "close", destructive: true, onPress: () => changeStatus(j.id, "closed") });
    }
    return out;
  };

  const meta = (icon: Parameters<typeof Icon>[0]["name"], value: string) => (
    <View key={value} style={{ flexDirection: row, alignItems: "center", gap: t.spacing.xs }}>
      <Icon name={icon} size={t.icon.xs} color={t.color.subtle} />
      <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
        {value}
      </Text>
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.ms, paddingBottom: t.spacing.xl }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle title="My jobs" eyebrow="Listings" right={<HeaderActions messagesTo="/(employer)/messages" notifTo="/(employer)/notifications" />} />

        {/* Same icon as the Vacancy management card on Home. */}
        <SectionCard label="Vacancy management" icon="briefcase">
          {/* Four numbers on the bare card read as one run-on sentence. Each
              now sits in its own inset tile, so the row scans as four figures
              rather than eight alternating lines of text. */}
          <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.sm }}>
            {metrics.map((m) => (
              <View
                key={m.label}
                style={{
                  flexGrow: 1,
                  flexBasis: "40%",
                  minWidth: 0,
                  backgroundColor: t.color.surface2,
                  borderRadius: t.radius.sm,
                  paddingVertical: t.spacing.sm,
                  paddingHorizontal: t.spacing.ms,
                }}
              >
                <Text raw style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, fontFamily: t.font.family.display, color: m.value === 0 ? t.color.muted : t.color[m.tone] }}>
                  {m.value}
                </Text>
                <Text raw numberOfLines={2} style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
                  {i18n.t(m.label)}
                </Text>
              </View>
            ))}
          </View>
          {summary.expiring > 0 ? (
            <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
              {i18n.t("{count} closing within {days} days.", { count: summary.expiring, days: EXPIRING_WINDOW_DAYS })}
            </Text>
          ) : null}
        </SectionCard>

        {/* Two full-width stacked buttons cost a third of the first screen and
            pushed the actual listings below the fold. */}
        <View style={{ flexDirection: row, gap: t.spacing.sm }}>
          {/* `sm`: at the full size "Find candidates" wrapped to two lines at half
              a phone's width. */}
          <View style={{ flex: 1 }}>
            <Button label="Post a job" icon="add" size="sm" onPress={() => router.push("/(employer)/post-job")} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Find candidates" icon="people" size="sm" variant="secondary" onPress={() => router.push("/(employer)/find-candidates")} />
          </View>
        </View>

        {jobs.length === 0 ? (
          <EmptyState icon="briefcase" title="No listings yet" body="Post your first job to start receiving applications." />
        ) : null}

        {/* With 125 active listings, scrolling was the only way to find the
            three drafts. The chips wrap rather than scroll sideways: cut off at
            the screen edge, "Clos…" looked like a broken label, not more chips. */}
        {jobs.length > 0 ? (
          <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.sm, paddingVertical: 2 }}>
            {filters.map((f) => (
              <Chip
                key={f.value}
                label={`${i18n.t(f.label)} (${f.count})`}
                selected={filter === f.value}
                onPress={() => setFilter(f.value)}
              />
            ))}
          </View>
        ) : null}

        {jobs.length > 0 && visible.length === 0 ? (
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, paddingVertical: t.spacing.md }}>
            No listings in this group.
          </Text>
        ) : null}

        {visible.map((j: any) => {
          const expired = isExpired(j.application_deadline);
          const live = isVisibleToSeekers(j);
          const stage =
            j.status === "draft" ? { label: "Draft", tone: "neutral" as const }
              : j.status === "closed" ? { label: "Closed", tone: "neutral" as const }
                : expired ? { label: "Expired", tone: "danger" as const }
                  : j.status === "paused" ? { label: "Paused", tone: "neutral" as const }
                    : live ? { label: "Live", tone: "success" as const }
                      : { label: j.status, tone: "neutral" as const };
          const count = j.applicant_count ?? 0;
          return (
            <Card key={j.id} style={{ gap: t.spacing.sm }}>
              {/* Status first: it is what tells the employer whether this
                  listing is doing anything at all. */}
              <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm, flexWrap: "wrap" }}>
                <Badge label={i18n.t(stage.label)} tone={stage.tone} />
                {j.is_featured ? <Badge label={i18n.t("Featured")} tone="premium" /> : null}
                {j.new_applicant_count > 0 ? (
                  <Badge label={i18n.t("{count} new", { count: j.new_applicant_count })} tone="brand" />
                ) : null}
              </View>

              <Text
                raw
                numberOfLines={2}
                style={{
                  fontSize: t.font.size.title,
                  lineHeight: t.font.line.title,
                  fontFamily: t.font.family.uiBold,
                  color: t.color.ink,
                }}
              >
                {formatJobTitle(j.title)}
              </Text>

              <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.ms }}>
                {j.location_text || j.location_mode
                  ? meta("location", [formatLocation(j.location_text), j.location_mode ? i18n.t(locationModeLabel(j.location_mode) ?? "") : null].filter(Boolean).join(" · "))
                  : null}
                {j.employment_type ? meta("briefcase", i18n.t(employmentTypeLabel(j.employment_type) ?? "")) : null}
                {formatSalary(j.salary_min, j.salary_max, j.salary_currency, i18n.isRTL)
                  ? meta("salary", formatSalary(j.salary_min, j.salary_max, j.salary_currency, i18n.isRTL)!)
                  : null}
                {j.created_at ? meta("clock", i18n.t("Posted {date}", { date: formatDate(j.created_at, i18n.language) })) : null}
                {j.application_deadline
                  ? meta(
                      "calendar",
                      i18n.t(expired ? "Closed {date}" : "Closes {date}", {
                        date: formatDate(j.application_deadline, i18n.language),
                      }),
                    )
                  : null}
              </View>

              {j.latest_applied_at ? (
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
                  {i18n.t("Latest application {date}", { date: formatDate(j.latest_applied_at, i18n.language) })}
                </Text>
              ) : null}

              <View style={{ height: 1, backgroundColor: t.color.line }} />

              {/* Applicants is the destination 90% of taps on this card want,
                  so it gets the width; Edit and the rest get their own boxes
                  rather than sharing a wrapped line of 13pt links. */}
              <View style={{ flexDirection: row, gap: t.spacing.sm, alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  {/* Always the solid button: the grey secondary read as disabled on
                      a job with no applicants yet, though it opens the list. */}
                  <Button
                    size="sm"
                    icon="people"
                    label={count === 1 ? i18n.t("1 applicant") : i18n.t("{count} applicants", { count })}
                    onPress={() => router.push({ pathname: "/(employer)/job-applicants", params: { jobId: j.id, title: j.title } })}
                  />
                </View>
                {/* Named, not bare pencil and gear glyphs testers couldn't tell apart. */}
                <Button
                  size="sm"
                  variant="secondary"
                  icon="edit"
                  label="Edit"
                  onPress={() => router.push({ pathname: "/(employer)/post-job", params: { id: j.id } })}
                />
                <Button size="sm" variant="secondary" icon="settings" label="More" onPress={() => setMenuFor(j)} />
              </View>
            </Card>
          );
        })}
      </ScrollView>

      {/* Mounted only while it is open. <Sheet> calls useSafeAreaInsets, which
          throws outside a provider, and an always-mounted Modal per screen is
          not free either. */}
      {menuFor ? (
        <Sheet
          visible
          onClose={() => setMenuFor(null)}
          title={menuFor.title}
          actions={menuActions(menuFor)}
        />
      ) : null}
    </SafeAreaView>
  );
}
