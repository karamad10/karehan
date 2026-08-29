import { useMemo } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { APPLICATION_STATUSES, statusMeta, type ApplicationStatus } from "@talentsouq/shared";
import { Badge, Card, Icon, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMyApplications } from "../applications/useMyApplications";
import { useMyInvites } from "../invites/useMyInvites";

/** Status → Badge tone. Mirrors StatusPill so a status reads the same everywhere. */
const TONES = {
  neutral: "neutral",
  review: "brand",
  shortlist: "brand",
  interview: "brand",
  offer: "success",
  hired: "success",
  rejected: "danger",
} as const;

/**
 * Seeker-only home extras shown above the feed.
 *
 * The four-tile quick-link grid that used to sit here is gone. Three of its four
 * tiles (Find jobs, Applications, Profile) linked to tabs that are in the tab
 * bar roughly 40pt below them — it doubled the navigation surface for no new
 * capability and was a third of everything stacked above the first post. The
 * fourth (Saved) lives on the Jobs screen.
 *
 * What remains earns its place: an invitation is time-sensitive and appears
 * nowhere else, and the applications summary carries per-status counts the tab
 * bar cannot show.
 */
export function SeekerHomeBlocks() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { data } = useMyApplications();
  const { pendingCount } = useMyInvites();

  const { counts, total } = useMemo(() => {
    const counts: Partial<Record<ApplicationStatus, number>> = {};
    for (const a of data ?? []) {
      const s = a.status as ApplicationStatus;
      counts[s] = (counts[s] ?? 0) + 1;
    }
    return { counts, total: (data ?? []).length };
  }, [data]);

  const row = i18n.isRTL ? "row-reverse" : "row";

  return (
    <View style={{ gap: t.spacing.ms }}>
      {pendingCount > 0 ? (
        <Card
          onPress={() => router.push("/(seeker)/invites")}
          style={{ flexDirection: row, alignItems: "center", gap: t.spacing.ms }}
        >
          {/* Was `accent` — the Featured/Premium colour. An invitation is not a
              paid feature; it is the most important thing on the screen. */}
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: t.radius.md,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.color.primaryTint,
            }}
          >
            <Icon name="send" size={20} color={t.color.primaryDeep} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: t.font.family.uiBold,
                fontSize: t.font.size.body,
                lineHeight: t.font.line.body,
                color: t.color.ink,
              }}
            >
              {pendingCount === 1 ? i18n.t("You have a new invitation") : `${pendingCount} ${i18n.t("new invitations")}`}
            </Text>
            <Text
              numberOfLines={1}
              style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
            >
              {i18n.t("Employers invited you to apply")}
            </Text>
          </View>
          <Icon name="chevronRight" size={16} color={t.color.subtle} />
        </Card>
      ) : null}

      <Card onPress={() => router.push("/(seeker)/applications")}>
        <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between" }}>
          <Text
            style={{
              fontSize: t.font.size.body,
              lineHeight: t.font.line.body,
              fontFamily: t.font.family.uiBold,
              color: t.color.ink,
            }}
          >
            {i18n.t("Your applications")}
          </Text>
          <Text
            raw
            style={{
              fontSize: t.font.size.lg,
              lineHeight: t.font.line.lg,
              fontFamily: t.font.family.uiBold,
              color: t.color.primary,
            }}
          >
            {String(total)}
          </Text>
        </View>
        {total === 0 ? (
          <Text style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
            {i18n.t("Jobs you apply to will show up here with their status.")}
          </Text>
        ) : (
          <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.sm }}>
            {APPLICATION_STATUSES.filter((s) => (counts[s] ?? 0) > 0).map((s) => {
              const meta = statusMeta(s);
              return (
                <Badge
                  key={s}
                  label={`${i18n.t(meta.label)} · ${counts[s]}`}
                  tone={TONES[meta.variant as keyof typeof TONES] ?? "neutral"}
                />
              );
            })}
          </View>
        )}
      </Card>
    </View>
  );
}
