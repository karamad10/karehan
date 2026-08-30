import { useState } from "react";
import { Alert, Linking, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Badge, Button, Card, EmptyState, ErrorState, SkeletonList, Text, StatusPill } from "../../src/ui";
import { TabScreen } from "../../src/ui/TabScreen";
import { ApplyStatusFeedback } from "../../src/applications/ApplyStatusFeedback";
import { useTheme } from "../../src/theme/useTheme";
import { useMyApplications } from "../../src/applications/useMyApplications";
import { useWithdrawApplication } from "../../src/applications/useWithdrawApplication";
import { useI18n } from "../../src/i18n/useI18n";
import { useStartMessageThread } from "../../src/messages/useMessages";

export default function Applications() {
  const t = useTheme(); const router = useRouter();
  const i18n = useI18n();
  const { data, isLoading, isError, isRefetching, refetch } = useMyApplications();
  const { confirmWithdraw, pendingId } = useWithdrawApplication();
  const { start } = useStartMessageThread();
  const [tab, setTab] = useState<"easy" | "external">("easy");

  const all = data ?? [];
  const easyCount = all.filter((a: any) => !a.isExternal).length;
  const externalCount = all.filter((a: any) => a.isExternal).length;
  const shown = all.filter((a: any) => (tab === "external" ? a.isExternal : !a.isExternal));

  const openMessages = async (applicationId: string) => {
    try {
      const threadId = await start(applicationId);
      router.push({ pathname: "/(seeker)/message-thread", params: { threadId } });
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't open messages"), e?.message ?? i18n.t("Please try again."));
    }
  };

  const tabButton = (value: "easy" | "external", label: string) => {
    const active = tab === value;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setTab(value)}
        style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: t.radius.md, backgroundColor: active ? t.color.primary : "transparent" }}
      >
        <Text style={{ color: active ? t.color.onPrimary : t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <TabScreen title="Applications" eyebrow="Tracking" notifTo="/(seeker)/notifications" messagesTo="/(seeker)/messages" gap="sm" refreshing={isRefetching} onRefresh={refetch}>
        <View style={{ flexDirection: "row", backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: 4, gap: 4 }}>
          {tabButton("easy", `${i18n.t("Easy Applies")}${easyCount ? ` (${easyCount})` : ""}`)}
          {tabButton("external", `${i18n.t("External Applies")}${externalCount ? ` (${externalCount})` : ""}`)}
        </View>
        {isLoading ? <SkeletonList count={3} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && shown.length === 0 ? (
          <EmptyState
            icon="doc"
            title={tab === "external" ? "No external applications" : "No applications yet"}
            body={tab === "external" ? "Jobs you apply to on a company's own site will show up here." : "Jobs you apply to will show up here with their status."}
          />
        ) : null}
        {shown.map((a: any) => (
          // Was a <SectionCard> whose required label shouted the company name in
          // ALL-CAPS above every row, with the job title as a <Text onPress>
          // pseudo-button. The whole card is now the tap target.
          <Card key={a.id} onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: a.job_id } })}>
            <View style={{ gap: 2 }}>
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
                {a.title}
              </Text>
              <Text
                raw
                numberOfLines={1}
                style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
              >
                {[a.company, new Date(a.created_at).toLocaleDateString()].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.sm }}>
              {/* Was an accentTint/accent pill — accent means Featured/Premium,
                  and applying on a company's own site is neither. */}
              {a.isExternal ? <Badge label={i18n.t("Applied externally")} tone="neutral" /> : <StatusPill status={a.status} />}
            </View>
            <View
              style={{
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: t.spacing.sm,
              }}
            >
              {a.isExternal ? (
                <Button label="Open posting" icon="globe" variant="secondary" size="sm" onPress={() => a.applyUrl && Linking.openURL(a.applyUrl).catch(() => {})} />
              ) : (
                <Button label="Message employer" icon="message" variant="secondary" size="sm" onPress={() => openMessages(a.id)} />
              )}
              {a.status === "submitted" ? (
                // Withdraw is destructive and was a <Text onPress> with no
                // accessibility role and no minimum tap target.
                <Button
                  label={pendingId === a.id ? "Withdrawing…" : "Withdraw"}
                  variant="ghost"
                  size="sm"
                  disabled={!!pendingId}
                  onPress={() => confirmWithdraw(a.id)}
                />
              ) : null}
            </View>
          </Card>
        ))}
        {!isLoading && !isError && all.length > 0 ? <ApplyStatusFeedback topic="apply_status" /> : null}
    </TabScreen>
  );
}
