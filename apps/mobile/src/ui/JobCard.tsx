import { memo } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { jobBadges, type JobBadgeTone } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
import { tapLight } from "../lib/haptics";
import { formatExperience } from "../jobs/experience";

// Friendly "last updated" label: today / yesterday / Nd ago / a date.
function updatedLabel(iso: string, t: (k: string) => string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return t("today");
  if (days === 1) return t("yesterday");
  if (days < 7) return `${days}${t("d ago")}`;
  return new Date(iso).toLocaleDateString();
}

// Memoized: list rows only re-render when their own props change (needs stable
// handler props from the parent — see the useCallback'd renderItem in jobs.tsx).
export const JobCard = memo(function JobCard({ job, company, bookmarked, match = 0, onPress, onBookmark }: {
  job: any; company?: { name?: string; logo_url?: string } | null; bookmarked: boolean; match?: number; onPress: () => void; onBookmark: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const sal = job.salary_min ? `${job.salary_currency ?? ""} ${job.salary_min}${job.salary_max ? `–${job.salary_max}` : ""}`.trim() : null;
  const exp = formatExperience(job.experience_min, job.experience_max, i18n.t);
  const badges = jobBadges(job);
  const badgeColor: Record<JobBadgeTone, string> = { apply: t.color.primaryDeep, new: t.color.successDeep, soon: t.color.accent };
  const badgeBg: Record<JobBadgeTone, string> = { apply: t.color.primaryTint, new: t.color.successTint, soon: t.color.accentTint };
  return (
    <Card onPress={onPress} highlighted={job.is_featured}>
      {job.is_featured ? <Text style={{ color: t.color.accent, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold, letterSpacing: 0.6, marginBottom: 8 }}>★ {i18n.t("Featured").toUpperCase()}</Text> : null}
      {job.recommendationReason ? <Text style={{ color: t.color.successDeep, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold, letterSpacing: 0.6, marginBottom: 8 }}>{i18n.t(job.recommendationReason).toUpperCase()}</Text> : null}
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 12, alignItems: "center" }}>
        {company?.logo_url ? (
          <Image source={{ uri: company.logo_url }} contentFit="cover" transition={150} style={{ width: 48, height: 48, borderRadius: t.radius.md, backgroundColor: t.color.successTint }} />
        ) : (
          <View style={{ width: 48, height: 48, borderRadius: t.radius.md, backgroundColor: t.color.successTint, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: t.font.size.lg, color: t.color.successDeep, fontFamily: t.font.family.uiBold }}>{(company?.name?.[0] ?? "•").toUpperCase()}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, lineHeight: 22 }}>{job.title}</Text>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4, marginTop: 3 }}>
            <Icon name="location" size={12} />
            <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted }} numberOfLines={1}>{[company?.name, job.location_text].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("Save job")} onPress={() => { tapLight(); onBookmark(); }} hitSlop={8}>
          <SymbolView
            name={{
              ios: bookmarked ? "bookmark.fill" : "bookmark",
              android: "bookmark",
              web: "bookmark",
            }}
            tintColor={bookmarked ? t.color.primary : t.color.muted}
            size={22}
            style={{ width: 22, height: 22 }}
          />
        </Pressable>
      </View>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.md, marginTop: 12, flexWrap: "wrap" }}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
          <Icon name="clock" size={12} />
          <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{job.employment_type?.replace("_", " ")}</Text>
        </View>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
          <Icon name="globe" size={12} />
          <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{job.location_mode}</Text>
        </View>
        {exp ? (
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
            <Icon name="briefcase" size={12} />
            <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted }}>{exp}</Text>
          </View>
        ) : null}
        {sal ? (
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 4 }}>
            <Icon name="salary" size={12} color={t.color.ink} />
            <Text raw style={{ fontSize: t.font.size.meta, color: t.color.ink, fontFamily: t.font.family.uiBold }}>{sal}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
        {badges.map((b) => (
          <View key={b.key} style={{ backgroundColor: badgeBg[b.tone], borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 9 }}>
            <Text style={{ color: badgeColor[b.tone], fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{i18n.t(b.label)}</Text>
          </View>
        ))}
        {match > 0 ? (
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 5, marginLeft: i18n.isRTL ? 0 : "auto", marginRight: i18n.isRTL ? "auto" : 0 }}>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{i18n.t("Job Match")}</Text>
            <View style={{ flexDirection: "row", gap: 3 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <View key={n} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: n <= match ? t.color.accent : t.color.line }} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
      {job.updated_at || job.created_at ? (
        <Text style={{ marginTop: 8, fontSize: t.font.size.micro, color: t.color.muted }}>
          {`${i18n.t("Updated")} ${updatedLabel(job.updated_at ?? job.created_at, i18n.t)}`}
        </Text>
      ) : null}
    </Card>
  );
});
