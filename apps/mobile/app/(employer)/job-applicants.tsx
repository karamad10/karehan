import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { APPLICATION_STATUSES, statusMeta, type ApplicationStatus } from "@talentsouq/shared";
import { Chip, Display, EmptyState, ErrorState, Icon, SkeletonList, Text, SectionCard, Avatar, StatusPill } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useJobApplicants } from "../../src/applications/useJobApplicants";

type Filter = ApplicationStatus | "all";

export default function JobApplicants() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { jobId, title } = useLocalSearchParams<{ jobId: string; title?: string }>();
  const { data, isLoading, isError, isRefetching, refetch } = useJobApplicants(jobId);
  const [filter, setFilter] = useState<Filter>("all");
  const [sortNewest, setSortNewest] = useState(true);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const a of data ?? []) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [data]);

  const visible = useMemo(() => {
    const filtered = (data ?? []).filter((a: any) => filter === "all" || a.status === filter);
    return [...filtered].sort((a: any, b: any) =>
      sortNewest ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at),
    );
  }, [data, filter, sortNewest]);

  const total = (data ?? []).length;

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
    >
      <Display raw style={{ fontSize: t.font.size.lg }}>{title ?? "Applicants"}</Display>

      {total > 0 ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.xs, paddingVertical: 2 }}
          >
            <Chip
              label={`${i18n.t("All")} (${total})`}
              selected={filter === "all"}
              onPress={() => setFilter("all")}
            />
            {APPLICATION_STATUSES.map((s) => (
              <Chip
                key={s}
                label={`${i18n.t(statusMeta(s).label)} (${counts[s] ?? 0})`}
                selected={filter === s}
                onPress={() => setFilter(s)}
              />
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            onPress={() => setSortNewest((v) => !v)}
            style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 5, alignSelf: i18n.isRTL ? "flex-start" : "flex-end" }}
          >
            <Icon name="clock" size={13} color={t.color.primary} />
            <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              {sortNewest ? "Newest" : "Oldest"}
            </Text>
          </Pressable>
        </>
      ) : null}

      {isLoading ? <SkeletonList count={3} /> : null}
      {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
      {!isLoading && !isError && total === 0 ? (
        <EmptyState icon="people" title="No applicants yet" body="When someone applies to this job, they will show up here." />
      ) : null}
      {!isLoading && !isError && total > 0 && visible.length === 0 ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, paddingVertical: t.spacing.md }}>
          No applicants match this filter.
        </Text>
      ) : null}

      {visible.map((a: any) => (
        <Pressable key={a.id} onPress={() => router.push({ pathname: "/(employer)/applicant", params: { applicationId: a.id } })}>
          <SectionCard label="Applicant" icon="person">
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 12, alignItems: "center" }}>
              <Avatar uri={a.avatar_url} monogram={(a.name?.[0] ?? "•").toUpperCase()} size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text raw style={{ fontSize: t.font.size.body, fontWeight: "700" }}>{a.name ?? "Applicant"}</Text>
                <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{a.headline ?? ""}</Text>
              </View>
            </View>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginTop: 11 }}>
              <StatusPill status={a.status} />
              <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{new Date(a.created_at).toLocaleDateString()}</Text>
            </View>
          </SectionCard>
        </Pressable>
      ))}
    </ScrollView>
  );
}
