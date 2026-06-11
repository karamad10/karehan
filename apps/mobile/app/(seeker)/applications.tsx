import { Alert, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Display, Text, SectionCard, StatusPill } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useMyApplications } from "../../src/applications/useMyApplications";
import { useI18n } from "../../src/i18n/useI18n";
import { useStartMessageThread } from "../../src/messages/useMessages";
export default function Applications() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, withdraw } = useMyApplications();
  const { start } = useStartMessageThread();
  const openMessages = async (applicationId: string) => {
    try {
      const threadId = await start(applicationId);
      router.push({ pathname: "/(seeker)/message-thread", params: { threadId } });
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't open messages"), e?.message ?? i18n.t("Please try again."));
    }
  };
  if (isLoading) return <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md }}><Text>Loading…</Text></ScrollView>;
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      <Display style={{ fontSize: t.font.size.display }}>Applications</Display>
      {(data ?? []).length === 0 ? <Text style={{ color: t.color.muted }}>{"You haven't applied to any jobs yet."}</Text> : null}
      {(data ?? []).map((a: any) => (
        <SectionCard key={a.id} label={a.company ?? "Application"}>
          <Text style={{ fontSize: t.font.size.title, fontWeight: "700" }} onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: a.job_id } })}>{a.title}</Text>
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
            <StatusPill status={a.status} />
            {a.status === "submitted" ? <Text onPress={() => withdraw(a.id)} style={{ color: t.color.danger, fontSize: t.font.size.micro }}>Withdraw</Text> : <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{new Date(a.created_at).toLocaleDateString()}</Text>}
          </View>
          <Text onPress={() => openMessages(a.id)} style={{ color: t.color.emerald, fontSize: t.font.size.meta, marginTop: 10, fontFamily: t.font.family.uiBold }}>Message employer</Text>
        </SectionCard>
      ))}
    </ScrollView>
  );
}
