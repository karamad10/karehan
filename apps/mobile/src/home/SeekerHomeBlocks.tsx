import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { APPLICATION_STATUSES, statusMeta, type ApplicationStatus } from "@talentsouq/shared";
import { Card, Icon, Text, type IconName } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMyApplications } from "../applications/useMyApplications";
import { useMyInvites } from "../invites/useMyInvites";

const QUICK_LINKS: { key: string; label: string; icon: IconName; to: Href }[] = [
  { key: "jobs", label: "Find jobs", icon: "search", to: "/(seeker)/jobs" },
  { key: "saved", label: "Saved", icon: "bookmark", to: { pathname: "/(seeker)/jobs", params: { view: "saved" } } },
  { key: "applications", label: "Applications", icon: "doc", to: "/(seeker)/applications" },
  { key: "profile", label: "Profile", icon: "person", to: "/(seeker)/profile" },
];

/**
 * Seeker-only home extras shown above the social feed: quick links to the main
 * destinations and a compact summary of the seeker's application statuses.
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

  return (
    <View style={{ gap: t.spacing.md }}>
      {pendingCount > 0 ? (
        <Card onPress={() => router.push("/(seeker)/invites")} style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.sm, borderColor: t.color.accent }}>
          <View style={{ width: 38, height: 38, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: t.color.accentTint }}>
            <Icon name="send" size={18} color={t.color.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: t.font.family.uiBold }}>
              {pendingCount === 1 ? i18n.t("You have a new invitation") : `${pendingCount} ${i18n.t("new invitations")}`}
            </Text>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{i18n.t("Employers invited you to apply")}</Text>
          </View>
        </Card>
      ) : null}
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
        {QUICK_LINKS.map((link) => (
          <Pressable
            key={link.key}
            accessibilityRole="button"
            accessibilityLabel={i18n.t(link.label)}
            onPress={() => router.push(link.to)}
            style={{ flex: 1, alignItems: "center", gap: 6, backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, paddingVertical: t.spacing.sm }}
          >
            <View style={{ width: 38, height: 38, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: t.color.primaryTint }}>
              <Icon name={link.icon} size={18} color={t.color.primaryDeep} />
            </View>
            <Text style={{ fontSize: t.font.size.micro, color: t.color.muted, fontFamily: t.font.family.uiBold }} numberOfLines={1}>
              {i18n.t(link.label)}
            </Text>
          </Pressable>
        ))}
      </View>

      <Card onPress={() => router.push("/(seeker)/applications")} style={{ gap: t.spacing.sm }}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontSize: t.font.size.body, fontFamily: t.font.family.uiBold }}>{i18n.t("Your applications")}</Text>
          <Text style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, color: t.color.primary }}>{total}</Text>
        </View>
        {total === 0 ? (
          <Text style={{ fontSize: t.font.size.meta, color: t.color.muted }}>
            {i18n.t("Jobs you apply to will show up here with their status.")}
          </Text>
        ) : (
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 6 }}>
            {APPLICATION_STATUSES.filter((s) => (counts[s] ?? 0) > 0).map((s) => (
              <View key={s} style={{ backgroundColor: t.color.primaryTint, borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 9 }}>
                <Text style={{ fontSize: t.font.size.micro, color: t.color.ink }}>
                  {i18n.t(statusMeta(s).label)} · {counts[s]}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}
