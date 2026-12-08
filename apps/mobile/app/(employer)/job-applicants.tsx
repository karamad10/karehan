import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { APPLICATION_STATUSES, statusMeta, type ApplicationStatus } from "@talentsouq/shared";
import { Chip, Display, EmptyState, ErrorState, Icon, SkeletonList, Text, Card, Avatar, StatusPill } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { DAY_MONTH, formatDate } from "../../src/lib/formatDate";
import { useJobApplicants } from "../../src/applications/useJobApplicants";

type Filter = ApplicationStatus | "all";

/**
 * One applicant, as a tile in a two-column grid.
 *
 * It used to be a full-width <SectionCard label="Applicant" icon="person">, so
 * every row carried a 36pt tinted person icon and the word "Applicant" above
 * the actual person's avatar and name — the same two facts, three times, on a
 * screen whose entire job is to list applicants. Six of them filled the screen
 * and you could see four.
 *
 * The tile drops both, and the grid gets roughly twice as many candidates in
 * front of the employer per scroll. The avatar is the identity, the name and
 * headline are the content, and status and date are the two things you scan
 * across rows — so they sit on one baseline at the foot of every tile.
 */
function ApplicantTile({ a, onPress }: { a: any; onPress: () => void }) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  return (
    <View style={{ flexGrow: 1, flexBasis: "47%", minWidth: 0 }}>
      {/* `padded={false}` + explicit padding: Card's default 16 padding and
          12 gap between three stacked children made a tile ~180pt tall — two
          of them filled the screen, which is not what a grid is for. */}
      {/* `flex: 1`, not `height: "100%"`: a percentage height inside a wrapping
          row resolves against the screen, and stretched every tile to the
          bottom of the page. */}
      <Card onPress={onPress} padded={false} style={{ flex: 1, gap: 0 }}>
        <View style={{ padding: t.spacing.ms, gap: t.spacing.sm, flex: 1 }}>
          {/* Avatar and name on one line. Stacking them cost a whole row of
              height per tile and bought nothing — the monogram is 32pt. */}
          <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm }}>
            <Avatar uri={a.avatar_url} monogram={(a.name?.[0] ?? "•").toUpperCase()} size="xs" />
            <Text
              raw
              numberOfLines={2}
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: t.font.size.body,
                lineHeight: t.font.line.meta,
                fontFamily: t.font.family.uiBold,
                color: t.color.ink,
              }}
            >
              {a.name ?? i18n.t("Applicant")}
            </Text>
          </View>
          {a.headline ? (
            <Text
              raw
              numberOfLines={1}
              style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}
            >
              {a.headline}
            </Text>
          ) : null}
          {/* Status and date share the last line and sit at the bottom, so
              they stay on one baseline across the row however long the names
              above them turn out to be. */}
          <View
            style={{
              flexDirection: row,
              alignItems: "center",
              justifyContent: "space-between",
              gap: t.spacing.xs,
              marginTop: "auto",
            }}
          >
            <StatusPill status={a.status} />
            <Text
              raw
              numberOfLines={1}
              style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: t.color.subtle }}
            >
              {formatDate(a.created_at, i18n.language, DAY_MONTH)}
            </Text>
          </View>
        </View>
      </Card>
    </View>
  );
}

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
  const row = i18n.isRTL ? "row-reverse" : "row";

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.ms, paddingBottom: t.spacing.xl }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
    >
      <Display raw style={{ fontSize: t.font.size.lg }}>{title ?? i18n.t("Applicants")}</Display>

      {total > 0 ? (
        <>
          {/* The filter row and the sort toggle share one line: they are the
              same decision ("which of these do I look at"), and stacking them
              cost a whole row of vertical space above the first candidate. */}
          <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flex: 1 }}
              contentContainerStyle={{ flexDirection: row, gap: t.spacing.sm, paddingVertical: 2 }}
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
              accessibilityLabel={i18n.t(sortNewest ? "Sort by oldest" : "Sort by newest")}
              onPress={() => setSortNewest((v) => !v)}
              hitSlop={8}
              style={({ pressed }) => ({
                flexDirection: row,
                alignItems: "center",
                justifyContent: "center",
                gap: t.spacing.xs,
                // Big enough to hit, quiet enough to lose an argument with the
                // filter chips: a full chip border here made "Newest" look like
                // the most important control on the screen, when it only
                // reorders what the filters have already chosen. No border, a
                // filled ground, and the label drops to the muted ink.
                minHeight: 40,
                paddingHorizontal: t.spacing.sm,
                borderRadius: t.radius.chip,
                backgroundColor: pressed ? t.color.primaryTint : t.color.surface2,
              })}
            >
              <Icon name="clock" size={t.icon.xs} color={t.color.muted} />
              <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                {sortNewest ? "Newest" : "Oldest"}
              </Text>
            </Pressable>
          </View>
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

      <View
        style={{
          flexDirection: row,
          flexWrap: "wrap",
          gap: t.spacing.ms,
          // `stretch` gives the two tiles in a row the same height (the taller
          // one's); each tile's Card fills its wrapper with `flex: 1`.
          alignItems: "stretch",
        }}
      >
        {visible.map((a: any) => (
          <ApplicantTile
            key={a.id}
            a={a}
            onPress={() => router.push({ pathname: "/(employer)/applicant", params: { applicationId: a.id } })}
          />
        ))}
      </View>
    </ScrollView>
  );
}
