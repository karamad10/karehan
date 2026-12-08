import { useState } from "react";
import { Alert, Linking, Pressable, RefreshControl, ScrollView, View } from "react-native";
import {
  EmptyState, ErrorState, Icon, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { TIME_ONLY, formatDate } from "../../src/lib/formatDate";
import {
  INTERVIEW_STATUS_LABELS, addDays, startOfDay, useInterviews, type Interview, type InterviewMode,
} from "../../src/employer/useInterviews";
import { InterviewFeedbackForm } from "../../src/employer/InterviewFeedbackForm";

const MODE_ICON: Record<InterviewMode, "video" | "phone" | "location"> = {
  video: "video",
  phone: "phone",
  on_site: "location",
};


/**
 * Interview Center (spec Section 5).
 *
 * "Today's Interviews" is the default range and is sorted by time ascending
 * (enforced in the query, not here). The week toggle exists because a day view
 * alone is empty most of the time for a small employer.
 *
 * ⚠ "Teams Integration" is NOT implemented: there is no Microsoft tenant or app
 * registration, so nothing here creates a Teams meeting. The row opens whatever
 * `meeting_url` was stored, which is the honest subset of that requirement.
 */
export default function Interviews() {
  const t = useTheme();
  const i18n = useI18n();
  const [range, setRange] = useState<"today" | "week">("today");
  // Only one evaluation form is open at a time — they are long.
  const [openFeedback, setOpenFeedback] = useState<string | null>(null);

  const from = startOfDay();
  const to = addDays(from, range === "today" ? 1 : 7);
  const { data, isLoading, isError, isRefetching, refetch } = useInterviews({ from, to });

  const openMeeting = async (interview: Interview) => {
    if (!interview.meeting_url) return;
    const ok = await Linking.canOpenURL(interview.meeting_url).catch(() => false);
    if (!ok) {
      Alert.alert(i18n.t("Can't open this link"), i18n.t("Please check the meeting link and try again."));
      return;
    }
    Linking.openURL(interview.meeting_url).catch(() => {
      Alert.alert(i18n.t("Can't open this link"), i18n.t("Please check the meeting link and try again."));
    });
  };

  if (isLoading) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><SkeletonList count={3} /></View>;
  if (isError) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><ErrorState onRetry={refetch} /></View>;

  const interviews = data ?? [];

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
    >
      <PageTitle title="Interview center" eyebrow="Interview" />

      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
        {(["today", "week"] as const).map((r) => {
          const active = range === r;
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setRange(r)}
              style={{
                minHeight: 40, justifyContent: "center",
                paddingHorizontal: t.spacing.md,
                borderRadius: t.radius.chip,
                backgroundColor: active ? t.color.primaryTint : t.color.surface2,
              }}
            >
              <Text
                raw
                style={{
                  fontSize: t.font.size.meta,
                  fontFamily: t.font.family.uiBold,
                  color: active ? t.color.onPrimaryTint : t.color.muted,
                }}
              >
                {r === "today" ? i18n.t("Today") : i18n.t("Next 7 days")}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {interviews.length === 0 ? (
        <EmptyState
          icon="calendar"
          title={range === "today" ? "No interviews today" : "No interviews scheduled"}
          body="Schedule an interview from an applicant's profile."
        />
      ) : null}

      {interviews.map((iv) => (
        <SectionCard
          key={iv.id}
          label={INTERVIEW_STATUS_LABELS[iv.status] ?? iv.status}
          icon={MODE_ICON[iv.mode]}
          action={iv.meeting_url ? "Join" : undefined}
          onAction={iv.meeting_url ? () => openMeeting(iv) : undefined}
        >
          <View
            style={{
              flexDirection: i18n.isRTL ? "row-reverse" : "row",
              alignItems: "center",
              gap: t.spacing.md,
            }}
          >
            <View style={{ alignItems: "center", minWidth: 66 }}>
              <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.display, color: t.color.ink }}>
                {formatDate(iv.scheduled_at, i18n.language, TIME_ONLY)}
              </Text>
              <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                {i18n.t("{count} min", { count: iv.duration_minutes })}
              </Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text raw numberOfLines={1} style={{ fontSize: t.font.size.body, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
                {iv.job_title ?? i18n.t("Interview")}
              </Text>
              {iv.candidate_name ? (
                <Text raw numberOfLines={1} style={{ fontSize: t.font.size.meta, color: t.color.muted }}>
                  {iv.candidate_name}
                </Text>
              ) : null}
              {iv.mode === "on_site" && iv.location ? (
                <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                  <Icon name="location" size={t.icon.xs} color={t.color.muted} />
                  <Text raw numberOfLines={1} style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                    {iv.location}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: openFeedback === iv.id }}
            onPress={() => setOpenFeedback((cur) => (cur === iv.id ? null : iv.id))}
            hitSlop={t.spacing.sm}
            style={{
              flexDirection: i18n.isRTL ? "row-reverse" : "row",
              alignItems: "center", gap: 6, marginTop: t.spacing.sm, minHeight: t.tap,
            }}
          >
            <Icon name="clipboard" size={t.icon.xs} color={t.color.primary} />
            <Text raw style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              {openFeedback === iv.id ? i18n.t("Hide feedback") : i18n.t("Interview feedback")}
            </Text>
          </Pressable>
        </SectionCard>
      ))}
      {openFeedback ? <InterviewFeedbackForm interviewId={openFeedback} /> : null}
    </ScrollView>
  );
}
