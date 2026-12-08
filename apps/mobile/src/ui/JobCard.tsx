import { memo } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { employmentTypeLabel, formatJobTitle, jobCompanyLabel, formatLocation, jobBadges, locationModeLabel, type JobBadgeTone } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { Badge, type BadgeTone } from "./Badge";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
import { tapLight } from "../lib/haptics";
import { jobExperienceLabel } from "../jobs/experience";
import { AccentEdge } from "./AccentEdge";

const BADGE_TONE: Record<JobBadgeTone, BadgeTone> = {
  apply: "brand",
  new: "success",
  soon: "danger",
};

/**
 * "AED 25,000–32,000": grouped digits so a range reads at a glance. Latin
 * digits in both languages, like the rest of the card's numbers.
 */
export function formatSalary(
  min: number | null | undefined,
  max: number | null | undefined,
  currency: string | null | undefined,
  rtl: boolean,
): string | null {
  if (!min) return null;
  const n = (v: number) => v.toLocaleString("en-US");
  const range = max && max !== min ? `${n(min)}–${n(max)}` : n(min);
  const text = `${currency ?? ""} ${range}`.trim();
  // Isolated left-to-right so "AED" stays before the numbers in an Arabic line.
  return rtl ? `\u2066${text}\u2069` : text;
}

/** "AED 25–35k / month": the Refresh card's short form. Falls back to full digits under 1,000. */
export function formatSalaryShort(
  min: number | null | undefined,
  max: number | null | undefined,
  currency: string | null | undefined,
  period: string | null | undefined,
  rtl: boolean,
  tr: (k: string) => string,
): string | null {
  if (!min) return null;
  const k = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : v.toLocaleString("en-US"));
  const both = max && max !== min;
  // "25–35k" when both are thousands; the k once, at the end.
  const range = both
    ? min >= 1000 && max >= 1000
      ? `${Math.round(min / 100) / 10}–${k(max)}`
      : `${k(min)}–${k(max)}`
    : k(min);
  const per = period === "month" ? tr("/ month") : period === "year" ? tr("/ year") : period === "hour" ? tr("/ hour") : "";
  const text = `${currency ?? ""} ${range}`.trim();
  return rtl ? `\u2066${text}\u2069 ${per}`.trim() : `${text} ${per}`.trim();
}

/** A 1–5 bucket, stated qualitatively. Rendering it as "83%" would fake precision the data doesn't have. */
export function matchLabel(match: number): string | null {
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
  company?: { name?: string | null; logo_url?: string | null; isFeaturedEmployer?: boolean; verified?: boolean } | null;
  bookmarked: boolean;
  match?: number;
  onPress: () => void;
  onBookmark: () => void;
}) {
  const t = useTheme();
  if (t.design === "refresh") {
    return <RefreshJobCard {...{ job, company, bookmarked, match, onPress, onBookmark }} />;
  }
  return <ClassicJobCard {...{ job, company, bookmarked, match, onPress, onBookmark }} />;
});

type JobCardProps = {
  job: any;
  company?: { name?: string | null; logo_url?: string | null; isFeaturedEmployer?: boolean; verified?: boolean } | null;
  bookmarked: boolean;
  match?: number;
  onPress: () => void;
  onBookmark: () => void;
};

function ClassicJobCard({ job, company, bookmarked, match = 0, onPress, onBookmark }: JobCardProps) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  // Company · location. Empty (no company, no location) → the line is skipped, not left blank.
  const where = [
    jobCompanyLabel({ companyName: company?.name, isConfidential: job.is_confidential }, i18n.language),
    formatLocation(job.location_text),
  ].filter(Boolean).join(" · ");

  const salary = formatSalary(job.salary_min, job.salary_max, job.salary_currency, i18n.isRTL);
  const experience = jobExperienceLabel(job, i18n.t);

  // One muted meta line instead of four icon+text clusters that wrapped to two rows.
  const meta = [
    job.employment_type ? i18n.t(employmentTypeLabel(job.employment_type) ?? "") : null,
    job.location_mode ? i18n.t(locationModeLabel(job.location_mode) ?? "") : null,
    experience,
  ]
    .filter(Boolean)
    .join(" · ");

  const badge = jobBadges(job)[0];
  const match_ = matchLabel(match);
  // The listing's own Featured flag only. A Premium employer's badge used to
  // tag every one of its jobs "Featured", so the word stopped meaning anything.
  const featured = !!job.is_featured;

  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: row, gap: t.spacing.ms, alignItems: "flex-start" }}>
        {company?.logo_url ? (
          // `contain` on a white tile: a wide logo (Triovate's wordmark) was
          // cropped to its middle letters by `cover`.
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: t.radius.md,
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: t.color.line,
              padding: 4,
              overflow: "hidden",
            }}
          >
            <Image source={{ uri: company.logo_url }} contentFit="contain" transition={150} style={{ flex: 1 }} />
          </View>
        ) : (
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: t.radius.md,
              backgroundColor: t.color.primaryTint,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              raw
              style={{ fontSize: t.font.size.title, color: t.color.onPrimaryTint, fontFamily: t.font.family.uiBold }}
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
            {formatJobTitle(job.title)}
          </Text>
          {where || company?.verified ? (
            <View style={{ flexDirection: row, alignItems: "center", gap: 4, minWidth: 0 }}>
            <Text
              raw
              numberOfLines={1}
              style={{ flexShrink: 1, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}
            >
              {where}
            </Text>
            {/* Only for employers a TRIOVATE admin has vetted; never self-awarded. */}
            {company?.verified ? (
              <View accessible accessibilityLabel={i18n.t("Verified employer")}>
                <Icon name="verified" size={t.icon.xs} color={t.color.primary} />
              </View>
            ) : null}
            </View>
          ) : null}
          {/* Salary is the differentiator: its own line, never truncated. The
              company, location and meta lines give way instead. */}
          {salary ? (
            <Text
              raw
              style={{
                fontSize: t.font.size.meta,
                lineHeight: t.font.line.meta,
                fontFamily: t.font.family.uiBold,
                // A data callout: accent-deep, the text-safe orange (the review's colour rule).
                color: t.color.accentDeep,
              }}
            >
              {salary}
            </Text>
          ) : null}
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
          accessibilityLabel={i18n.t(bookmarked ? "Job saved" : "Save job")}
          accessibilityState={{ selected: bookmarked }}
          onPress={() => {
            tapLight();
            onBookmark();
          }}
          hitSlop={12}
        >
          <Icon
            name={bookmarked ? "bookmarkFilled" : "bookmark"}
            size={t.icon.md}
            color={bookmarked ? t.color.primary : t.color.subtle}
          />
        </Pressable>
      </View>

      {match_ || badge || featured ? (
        <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm, flexWrap: "wrap" }}>
          {/* The chip vocabulary is Featured · Easy Apply / External · New ·
              Closing soon. accent appears here and nowhere else in the UI. */}
          {featured ? <Badge label={i18n.t("Featured")} tone="premium" /> : null}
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
}

/** "Posted today" / "Posted 3 days ago"; nothing past a month (the date adds little on a card). */
function postedLabel(iso: string | null | undefined, tr: (k: string, v?: Record<string, string | number>) => string): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return null;
  const days = Math.floor((Date.now() - then) / 864e5);
  if (days <= 0) return tr("Posted today");
  if (days === 1) return tr("Posted 1 day ago");
  if (days <= 30) return tr("Posted {n} days ago", { n: days });
  return null;
}

/**
 * Refresh: an editorial listing. A near-square card on a hairline, the company
 * initial on a cream tile, the title in the display face, then a ruled footer
 * with the salary on one side and the chips on the other. A Featured listing
 * carries the orange leading edge the buttons use.
 */
function RefreshJobCard({ job, company, bookmarked, match = 0, onPress, onBookmark }: JobCardProps) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  // Company · location. Empty (no company, no location) → the line is skipped, not left blank.
  const where = [
    jobCompanyLabel({ companyName: company?.name, isConfidential: job.is_confidential }, i18n.language),
    formatLocation(job.location_text),
  ].filter(Boolean).join(" · ");
  const textAlign = i18n.isRTL ? "right" : "left";

  const salary = formatSalaryShort(job.salary_min, job.salary_max, job.salary_currency, job.salary_period, i18n.isRTL, i18n.t);
  const meta = [
    job.employment_type ? i18n.t(employmentTypeLabel(job.employment_type) ?? "") : null,
    job.location_mode ? i18n.t(locationModeLabel(job.location_mode) ?? "") : null,
    postedLabel(job.created_at, i18n.t),
  ]
    .filter(Boolean)
    .join(" · ");
  const badge = jobBadges(job)[0];
  const match_ = matchLabel(match);
  const featured = !!job.is_featured;
  // Featured is the eyebrow and the orange edge; the chip is the apply route.
  const chip = badge ? i18n.t(badge.label) : null;
  const hasFooter = !!salary || !!chip || !!match_;
  const TILE = 52;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: t.color.surface,
        borderWidth: 1,
        borderColor: t.color.line,
        borderRadius: t.radius.xs,
        overflow: "hidden",
        padding: t.spacing.md,
        gap: t.spacing.sm,
        opacity: pressed ? 0.85 : 1,
        ...(featured ? { [i18n.isRTL ? "borderRightWidth" : "borderLeftWidth"]: 0 } : null),
      })}
    >
      {featured ? <AccentEdge isRTL={i18n.isRTL} inset={1} /> : null}

      <View style={{ flexDirection: row, gap: t.spacing.md, alignItems: "flex-start" }}>
        <View
          style={{
            width: TILE,
            height: TILE,
            borderRadius: t.radius.xs,
            borderWidth: company?.logo_url ? 1 : 0,
            borderColor: t.color.line,
            backgroundColor: company?.logo_url ? "#FFFFFF" : t.color.primary,
            alignItems: "center",
            justifyContent: "center",
            padding: company?.logo_url ? 5 : 0,
            overflow: "hidden",
          }}
        >
          {company?.logo_url ? (
            <Image source={{ uri: company.logo_url }} contentFit="contain" transition={150} style={{ width: "100%", height: "100%" }} />
          ) : (
            <Text raw style={{ fontSize: 24, lineHeight: 30, color: t.color.onPrimary, fontFamily: t.font.family.display }}>
              {(company?.name?.[0] ?? "?").toUpperCase()}
            </Text>
          )}
        </View>

        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          {featured ? (
            <Text
              raw
              style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, letterSpacing: 1, color: t.color.accentDeep, fontFamily: t.font.family.uiBold, textAlign }}
            >
              {i18n.t("Featured").toUpperCase()}
            </Text>
          ) : null}
          <Text
            raw
            numberOfLines={2}
            style={{ fontSize: 19, lineHeight: 24, fontFamily: t.font.family.display, color: t.color.ink, textAlign }}
          >
            {formatJobTitle(job.title)}
          </Text>
          {where || company?.verified ? (
            <View style={{ flexDirection: row, alignItems: "center", gap: 4, minWidth: 0 }}>
            <Text raw numberOfLines={1} style={{ flexShrink: 1, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
              {where}
            </Text>
            {company?.verified ? (
              <View accessible accessibilityLabel={i18n.t("Verified employer")}>
                <Icon name="verified" size={t.icon.xs} color={t.color.primary} />
              </View>
            ) : null}
            </View>
          ) : null}
          {meta ? (
            <Text raw numberOfLines={1} style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted, textAlign }}>
              {meta}
            </Text>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t(bookmarked ? "Job saved" : "Save job")}
          accessibilityState={{ selected: bookmarked }}
          onPress={() => {
            tapLight();
            onBookmark();
          }}
          hitSlop={12}
        >
          <Icon name={bookmarked ? "bookmarkFilled" : "bookmark"} size={t.icon.md} color={bookmarked ? t.color.accent : t.color.ink} />
        </Pressable>
      </View>

      {hasFooter ? (
        // Salary | ★ match ……… apply chip, on a rule under the details.
        <View
          style={{
            flexDirection: row,
            alignItems: "center",
            gap: t.spacing.ms,
            borderTopWidth: 1,
            borderTopColor: t.color.line,
            paddingTop: t.spacing.sm,
            // The card's padding below is tightened to match (see marginBottom).
            marginBottom: -t.spacing.xs,
          }}
        >
          {salary ? (
            <Text
              raw
              numberOfLines={1}
              style={{ flexShrink: 1, fontSize: t.font.size.body, lineHeight: t.font.line.body, fontFamily: t.font.family.uiBold, color: t.color.accentDeep }}
            >
              {salary}
            </Text>
          ) : null}
          {salary && match_ ? <View style={{ width: 1, alignSelf: "stretch", backgroundColor: t.color.line }} /> : null}
          {match_ ? (
            <View style={{ flexDirection: row, alignItems: "center", gap: 4, flexShrink: 1 }}>
              <Text raw style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.accent }}>★</Text>
              <Text raw numberOfLines={1} style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.accentDeep, fontFamily: t.font.family.uiMedium }}>
                {i18n.t(match_)}
              </Text>
            </View>
          ) : null}
          <View style={{ flex: 1 }} />
          {chip ? (
            <View style={{ borderWidth: 1, borderColor: t.color.ink, borderRadius: t.radius.xs, paddingHorizontal: 10, paddingVertical: 2 }}>
              <Text raw style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.ink, fontFamily: t.font.family.uiMedium }}>
                {chip}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}
