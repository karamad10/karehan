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
    <Pressable onPress={onPress} style={{ backgroundColor: t.color.surface, borderRadius: t.radius.lg, padding: t.spacing.md }}>
      {job.is_featured ? <Text style={{ color: t.color.ochre, fontSize: t.font.size.micro, fontWeight: "700", marginBottom: 8 }}>★ {i18n.t("Featured").toUpperCase()}</Text> : null}
      {job.recommendationReason ? <Text style={{ color: t.color.emerald, fontSize: t.font.size.micro, fontWeight: "700", marginBottom: 8 }}>{i18n.t(job.recommendationReason).toUpperCase()}</Text> : null}
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: 13, backgroundColor: t.color.tint, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: t.font.size.lg, color: t.color.emeraldDeep, fontFamily: t.font.family.display }}>{(company?.name?.[0] ?? "•").toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text raw style={{ fontSize: t.font.size.title, fontWeight: "700" }}>{job.title}</Text>
          <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, marginTop: 3 }}>{[company?.name, job.location_text].filter(Boolean).join(" · ")}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("Save job")} onPress={onBookmark}>
          <Text style={{ fontSize: t.font.size.lg, color: bookmarked ? t.color.emerald : t.color.muted }}>🔖</Text>
        </Pressable>
      </View>
      <Text style={{ fontSize: t.font.size.meta, color: t.color.muted, marginTop: 11 }}>
        {job.employment_type?.replace("_", " ")} · {job.location_mode}{sal ? "  ·  " : ""}{sal ? <Text style={{ color: t.color.ink, fontWeight: "600" }}>{sal}</Text> : null}
      </Text>
    </Pressable>
  );
}
