import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Display, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import { useMessageThreads } from "./useMessages";

export function InboxScreen() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { role } = useAuth();
  const { data, isLoading } = useMessageThreads();
  const threadPath = role === "employer" ? "/(employer)/message-thread" : "/(seeker)/message-thread";

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}
    >
      <Display style={{ fontSize: t.font.size.display }}>Messages</Display>
      {isLoading ? <Text>Loading…</Text> : null}
      {!isLoading && (data ?? []).length === 0 ? (
        <Text style={{ color: t.color.muted }}>No messages yet.</Text>
      ) : null}
      {(data ?? []).map((thread) => (
        <Pressable
          key={thread.id}
          onPress={() => router.push({ pathname: threadPath, params: { threadId: thread.id } })}
        >
          <SectionCard label={thread.premiumPinned ? "Premium" : "Conversation"}>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold }}>
                  {thread.otherName}
                </Text>
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, marginTop: 3 }}>
                  {thread.jobTitle ?? thread.subtitle ?? ""}
                </Text>
              </View>
              <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
                {new Date(thread.lastAt).toLocaleDateString()}
              </Text>
            </View>
            <Text
              raw
              numberOfLines={2}
              style={{ color: thread.lastBody ? t.color.ink : t.color.muted, fontSize: t.font.size.meta, marginTop: 10 }}
            >
              {thread.lastBody ?? thread.postPreview ?? "Start the conversation."}
            </Text>
          </SectionCard>
        </Pressable>
      ))}
    </ScrollView>
  );
}
