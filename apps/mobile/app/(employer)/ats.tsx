import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ATS_STAGES, stageLabel, stageStatuses, type AtsStage,
} from "@talentsouq/shared";
import {
  AtsFunnelRow, EmptyState, ErrorState, PageTitle, SectionCard, SkeletonList, StatusPill, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { formatDate } from "../../src/lib/formatDate";
import { useAtsFunnel } from "../../src/employer/useAtsFunnel";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";

function isStage(v: string | undefined): v is AtsStage {
  return !!v && (ATS_STAGES as readonly string[]).includes(v);
}

/**
 * Applicant Tracking System (spec Section 3).
 *
 * The funnel bubbles at the top are tappable; selecting one filters the board
 * below to that stage. `?stage=` is accepted so the dashboard tiles and the
 * notification deep links can land directly on a filtered board.
 */
export default function Ats() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ stage?: string }>();

  const { data, funnel, total, isLoading, isError, isRefetching, refetch } = useAtsFunnel();
  const jobs = useEmployerJobs();

  const [selected, setSelected] = useState<AtsStage | null>(
    isStage(params.stage) ? params.stage : null,
  );

  const titleByJob = useMemo(() => {
    const map = new Map<string, string>();
    for (const j of (jobs.data ?? []) as { id: string; title: string }[]) map.set(j.id, j.title);
    return map;
  }, [jobs.data]);

  const rows = useMemo(() => {
    const all = data ?? [];
    if (!selected) return all.filter((a) => a.status !== "rejected");
    const allowed = new Set<string>(stageStatuses(selected));
    return all.filter((a) => allowed.has(a.status));
  }, [data, selected]);

  if (isLoading) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><SkeletonList count={3} /></View>;
  if (isError) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><ErrorState onRetry={refetch} /></View>;

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
    >
      <PageTitle title="Pipeline" eyebrow="Hire" />

      <SectionCard label="Applicant pipeline" icon="people">
        <AtsFunnelRow
          funnel={funnel}
          selected={selected}
          onSelect={(stage) => setSelected((cur) => (cur === stage ? null : stage))}
        />
      </SectionCard>

      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {selected
            ? `${i18n.t(stageLabel(selected))} · ${rows.length}`
            : `${i18n.t("In pipeline")} · ${total}`}
        </Text>
        {selected ? (
          <Pressable accessibilityRole="button" hitSlop={t.spacing.ms} onPress={() => setSelected(null)}>
            <Text raw style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              {i18n.t("Clear filter")}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {rows.length === 0 ? (
        <EmptyState
          icon="people"
          title="Nothing at this stage"
          body="Applications move through the pipeline as you update their status."
        />
      ) : null}

      {rows.map((a) => (
        <Pressable
          key={a.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: "/(employer)/applicant", params: { applicationId: a.id } })}
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <SectionCard label={titleByJob.get(a.job_id) ?? i18n.t("Job")} icon="briefcase">
            <View
              style={{
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: t.spacing.sm,
              }}
            >
              <StatusPill status={a.status} />
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
                {formatDate(a.created_at, i18n.language)}
              </Text>
            </View>
          </SectionCard>
        </Pressable>
      ))}
    </ScrollView>
  );
}
