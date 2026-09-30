import { memo } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { employmentTypeLabel, jobBadges, locationModeLabel, type JobBadgeTone } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { Badge, type BadgeTone } from "./Badge";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
import { tapLight } from "../lib/haptics";
import { formatExperience } from "../jobs/experience";

const BADGE_TONE: Record<JobBadgeTone, BadgeTone> = {
  apply: "brand",
  new: "success",
  soon: "danger",
};

/** A 1–5 bucket, stated qualitatively. Rendering it as "83%" would fake precision the data doesn't have. */
function matchLabel(match: number): string | null {
  if (match >= 5) return "Excellent match";
  if (match === 4) return "Strong match";
  if (match === 3) return "Good match";
  return null;
}

/**
 * The most-repeated surface in the app, and previously the densest: up to 16
 * discrete elements inside one bordered + shadowed card — two stacked ALL-CAPS
 * eyebrows, a ★ text glyph, a 48px logo well tinted `successTint` (so every
 * company sat in a green box that read as a positive status), four icon+text
 * meta items, a badge row, a five-dot match meter painted in the Premium-only
 * accent, and an "Updated N days ago" footer.
 *
 * Now five: logo · title · company and location · one meta line · match. The
 * bookmark and an optional Featured badge sit on the same row as the title.
 * Roughly 40% less vertical space, so three jobs fit above the fold instead of
 * one and a half.
 */
export const JobCard = memo(function JobCard({
  job,
  company,
  bookmarked,
  match = 0,
  onPress,
  onBookmark,
}: {
  job: any;
  company?: { name?: string; logo_url?: string; isFeaturedEmployer?: boolean } | null;
  bookmarked: boolean;
  match?: number;
  onPress: () => void;
  onBookmark: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";

  const salary = job.salary_min
    ? `${job.salary_currency ?? ""} ${job.salary_min}${job.salary_max ? `–${job.salary_max}` : ""}`.trim()
    : null;
  const experience = formatExperience(job.experience_min, job.experience_max, i18n.t);

  // One muted meta line instead of four icon+text clusters that wrapped to two rows.
  const meta = [
    job.employment_type ? i18n.t(employmentTypeLabel(job.employment_type) ?? "") : null,
    job.location_mode ? i18n.t(locationModeLabel(job.location_mode) ?? "") : null,
    experience,
    salary,
  ]
    .filter(Boolean)
    .join(" · ");

  const badge = jobBadges(job)[0];
  const match_ = matchLabel(match);

  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: row, gap: t.spacing.ms, alignItems: "flex-start" }}>
        {company?.logo_url ? (
          <Image
            source={{ uri: company.logo_url }}
            contentFit="cover"
            transition={150}
            style={{ width: 44, height: 44, borderRadius: t.radius.md, backgroundColor: t.color.surface2 }}
          />
        ) : (
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: t.radius.md,
              backgroundColor: t.color.surface2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              raw
              style={{ fontSize: t.font.size.title, color: t.color.muted, fontFamily: t.font.family.uiBold }}
            >
              {(company?.name?.[0] ?? "?").toUpperCase()}
            </Text>
          </View>
        )}

        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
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
            {job.title}
          </Text>
          <Text
            raw
            numberOfLines={1}
            style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}
          >
            {[company?.name, job.location_text].filter(Boolean).join(" · ")}
          </Text>
          {meta ? (
            <Text
              raw
              numberOfLines={1}
              style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}
            >
              {meta}
            </Text>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t("Save job")}
          accessibilityState={{ selected: bookmarked }}
          onPress={() => {
            tapLight();
            onBookmark();
          }}
          hitSlop={12}
        >
          <Icon name="bookmark" size={t.icon.md} color={bookmarked ? t.color.primary : t.color.subtle} />
        </Pressable>
      </View>

      {match_ || badge || job.is_featured || company?.isFeaturedEmployer ? (
        <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm, flexWrap: "wrap" }}>
          {/* accent appears here and nowhere else in the UI */}
          {job.is_featured ? <Badge label={i18n.t("Featured")} tone="premium" /> : null}
          {/* The employer's Premium badge, not the listing's. Suppressed when
              the listing is itself featured so the card never shows two
              near-identical premium chips side by side. */}
          {company?.isFeaturedEmployer && !job.is_featured
            ? <Badge label={i18n.t("Featured employer")} tone="premium" />
            : null}
          {badge ? <Badge label={i18n.t(badge.label)} tone={BADGE_TONE[badge.tone]} /> : null}
          {match_ ? (
            <Text
              style={{
                color: t.color.primary,
                fontSize: t.font.size.meta,
                lineHeight: t.font.line.meta,
                fontFamily: t.font.family.uiBold,
              }}
            >
              {match_}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
});
