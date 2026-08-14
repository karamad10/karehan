import { View } from "react-native";
import { useRouter } from "expo-router";
import { Avatar, Card, EmptyState, ErrorState, SkeletonList, Text } from "../ui";
import { TabScreen } from "../ui/TabScreen";
import { useTheme } from "../theme/useTheme";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import { useMessageThreads } from "./useMessages";

export function InboxScreen() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { role } = useAuth();
  const { data, isLoading, isError, isRefetching, refetch } = useMessageThreads();
  const threadPath = role === "employer" ? "/(employer)/message-thread" : "/(seeker)/message-thread";
  const bellPath = role === "employer" ? "/(employer)/notifications" : "/(seeker)/notifications";

  return (
    <TabScreen title="Messages" notifTo={bellPath} gap="sm" refreshing={isRefetching} onRefresh={refetch}>
        {isLoading ? <SkeletonList count={4} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && (data ?? []).length === 0 ? (
          <EmptyState icon="message" title="No messages yet" body="Conversations with employers and applicants will appear here." />
        ) : null}
        {(data ?? []).map((thread) => (
          <Card
            key={thread.id}
            onPress={() => router.push({ pathname: threadPath, params: { threadId: thread.id } })}
            highlighted={thread.premiumPinned}
          >
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
              <Avatar monogram={(thread.otherName?.[0] ?? "•").toUpperCase()} size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", gap: t.spacing.sm }}>
                  <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, flex: 1 }} numberOfLines={1}>
                    {thread.otherName}
                  </Text>
                  <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
                    {new Date(thread.lastAt).toLocaleDateString()}
                  </Text>
                </View>
                {thread.jobTitle || thread.subtitle ? (
                  <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, marginTop: 2 }} numberOfLines={1}>
                    {thread.jobTitle ?? thread.subtitle ?? ""}
                  </Text>
                ) : null}
              </View>
            </View>
            <Text
              raw
              numberOfLines={2}
              style={{ color: thread.lastBody ? t.color.ink : t.color.muted, fontSize: t.font.size.meta, marginTop: 10 }}
            >
              {thread.lastBody ?? thread.postPreview ?? "Start the conversation."}
            </Text>
          </Card>
        ))}
    </TabScreen>
  );
}
