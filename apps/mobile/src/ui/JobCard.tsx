import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

export function JobCard({ job, company, bookmarked, onPress, onBookmark }: {
  job: any; company?: { name?: string; logo_url?: string } | null; bookmarked: boolean; onPress: () => void; onBookmark: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const sal = job.salary_min ? `${job.salary_currency ?? ""} ${job.salary_min}${job.salary_max ? `–${job.salary_max}` : ""}`.trim() : null;
  return (
    <Pressable
      onPress={onPress}
      style={{
        backgroundColor: t.color.surface,
        borderColor: t.color.line,
        borderWidth: 1,
        borderRadius: t.radius.lg,
        padding: t.spacing.md,
        shadowColor: t.color.ink,
        shadowOpacity: 0.04,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 1,
      }}
    >
      {job.is_featured ? <Text style={{ color: t.color.ochre, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold, letterSpacing: 0.6, marginBottom: 8 }}>★ {i18n.t("Featured").toUpperCase()}</Text> : null}
      {job.recommendationReason ? <Text style={{ color: t.color.emerald, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold, letterSpacing: 0.6, marginBottom: 8 }}>{i18n.t(job.recommendationReason).toUpperCase()}</Text> : null}
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 12, alignItems: "center" }}>
        <View style={{ width: 48, height: 48, borderRadius: t.radius.md, backgroundColor: t.color.tint, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: t.font.size.lg, color: t.color.emeraldDeep, fontFamily: t.font.family.uiBold }}>{(company?.name?.[0] ?? "•").toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, lineHeight: 22 }}>{job.title}</Text>
          <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, marginTop: 3 }}>{[company?.name, job.location_text].filter(Boolean).join(" · ")}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("Save job")} onPress={onBookmark} hitSlop={8}>
          <Text style={{ fontSize: t.font.size.lg, color: bookmarked ? t.color.emerald : t.color.muted }}>🔖</Text>
        </Pressable>
      </View>
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted, marginTop: 12 }}>
        {job.employment_type?.replace("_", " ")} · {job.location_mode}{sal ? "  ·  " : ""}{sal ? <Text style={{ fontSize: t.font.size.meta, color: t.color.ink, fontFamily: t.font.family.uiBold }}>{sal}</Text> : null}
      </Text>
    </Pressable>
  );
}
