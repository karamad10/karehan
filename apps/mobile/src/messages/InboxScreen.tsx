import { View } from "react-native";
import { useRouter } from "expo-router";
import { Avatar, Card, EmptyState, ErrorState, SkeletonList, Text } from "../ui";
import { TabScreen } from "../ui/TabScreen";
import { useTheme } from "../theme/useTheme";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import { formatDate } from "../lib/formatDate";
import { useMessageThreads, useUnreadThreadIds } from "./useMessages";

export function InboxScreen() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { role } = useAuth();
  const { data, isLoading, isError, isRefetching, refetch } = useMessageThreads();
  // The header badge counted these and the list showed nothing, so a "5" had no
  // way of being resolved: every row looked identical whether it held a new
  // message or a year-old one. Same source as the badge, so the two can never
  // disagree.
  const unreadIds = useUnreadThreadIds();
  const threadPath = role === "employer" ? "/(employer)/message-thread" : "/(seeker)/message-thread";
  const base = role === "employer" ? "/(employer)" : "/(seeker)";
  const row = i18n.isRTL ? "row-reverse" : "row";

  return (
    <TabScreen
      title="Messages"
      back
      activeAction="messages"
      messagesTo={`${base}/messages`}
      notifTo={`${base}/notifications`}
      gap="sm" refreshing={isRefetching} onRefresh={refetch}>
        {isLoading ? <SkeletonList count={4} /> : null}
        {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && (data ?? []).length === 0 ? (
          <EmptyState icon="message" title="No messages yet" body="Conversations with employers and applicants will appear here." />
        ) : null}
        {!isLoading && unreadIds.size > 0 ? (
          <Text
            style={{ color: t.color.primaryDeep, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}
          >
            {i18n.t("{count} unread", { count: unreadIds.size })}
          </Text>
        ) : null}
        {(data ?? []).map((thread) => {
          const unread = unreadIds.has(thread.id);
          return (
          <Card
            key={thread.id}
            onPress={() => router.push({ pathname: threadPath, params: { threadId: thread.id } })}
            highlighted={thread.premiumPinned}
            style={unread ? { backgroundColor: t.color.surface2, borderColor: t.color.primary } : undefined}
          >
            <View style={{ flexDirection: row, alignItems: "center", gap: 12 }}>
              <Avatar monogram={(thread.otherName?.[0] ?? "•").toUpperCase()} size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: row, justifyContent: "space-between", gap: t.spacing.sm }}>
                  <View style={{ flexDirection: row, alignItems: "center", gap: 7, flex: 1, minWidth: 0 }}>
                    {/* A dot, not just weight: bold-vs-regular is invisible on a
                        list where half the names are Arabic script. */}
                    {unread ? (
                      <View
                        testID="unread-dot"
                        style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.color.primary }}
                      />
                    ) : null}
                    <Text
                      raw
                      style={{
                        fontSize: t.font.size.title,
                        fontFamily: unread ? t.font.family.display : t.font.family.uiBold,
                        color: t.color.ink,
                        flexShrink: 1,
                      }}
                      numberOfLines={1}
                    >
                      {thread.otherNameIsFallback ? i18n.t(thread.otherName) : thread.otherName}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: unread ? t.color.primaryDeep : t.color.muted,
                      fontSize: t.font.size.micro,
                      fontFamily: unread ? t.font.family.uiBold : undefined,
                    }}
                  >
                    {formatDate(thread.lastAt, i18n.language)}
                  </Text>
                </View>
                {thread.jobTitle || thread.subtitle || thread.subtitleKey ? (
                  <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, marginTop: 2 }} numberOfLines={1}>
                    {thread.jobTitle || thread.subtitle || (thread.subtitleKey ? i18n.t(thread.subtitleKey) : "")}
                  </Text>
                ) : null}
              </View>
            </View>
            <Text
              raw
              numberOfLines={2}
              style={{
                color: unread ? t.color.ink : thread.lastBody ? t.color.muted : t.color.subtle,
                fontFamily: unread ? t.font.family.uiBold : undefined,
                fontSize: t.font.size.meta,
                marginTop: 10,
              }}
            >
              {thread.lastBody ?? thread.postPreview ?? i18n.t("Start the conversation.")}
            </Text>
          </Card>
          );
        })}
    </TabScreen>
  );
}
