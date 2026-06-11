import { ScrollView, View, Alert } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Display, Text, Button, SectionCard } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { useI18n } from "../../src/i18n/useI18n";
import { isExpired } from "@karehan/shared";

export default function MyJobs() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, setStatus } = useEmployerJobs();
  const changeStatus = (id: string, status: "active" | "paused" | "closed") => {
    setStatus(id, status).catch(() => Alert.alert(i18n.t("Couldn't update the job"), i18n.t("Please try again.")));
  };
  if (isLoading) return <Screen><Text>Loading…</Text></Screen>;
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }}>
        <Display style={{ fontSize: t.font.size.display }}>My jobs</Display>
        <Button label="+ Post" accent="employer" onPress={() => router.push("/(employer)/post-job")} />
      </View>
      {(data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>No listings yet.</Text> : null}
      {(data ?? []).map((j: any) => {
        const label = isExpired(j.application_deadline) ? "Expired" : j.status;
        return (
          <SectionCard key={j.id} label={label} action="Edit" onAction={() => router.push({ pathname: "/(employer)/post-job", params: { id: j.id } })}>
            <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }}>{j.title}</Text>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{j.employment_type?.replace("_", " ")} · {j.location_mode} · closes {j.application_deadline}</Text>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 14, marginTop: 8 }}>
              {j.status !== "closed" ? <Text onPress={() => changeStatus(j.id, j.status === "paused" ? "active" : "paused")} style={{ color: t.color.indigo, fontSize: t.font.size.meta }}>{j.status === "paused" ? "Resume" : "Pause"}</Text> : null}
              {j.status !== "closed" ? <Text onPress={() => changeStatus(j.id, "closed")} style={{ color: t.color.danger, fontSize: t.font.size.meta }}>Close</Text> : null}
            </View>
          </SectionCard>
        );
      })}
    </ScrollView>
  );
}
