import { useEffect, useState } from "react";
import { Alert, RefreshControl, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Button, Display, Input, KeyboardFormScrollView, SectionCard, SkeletonList, Text } from "../ui";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import { useTheme } from "../theme/useTheme";
import { useMarkThreadRead, useMessageThread } from "./useMessages";

export function ThreadScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const { userId } = useAuth();
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const { data, isLoading, isRefetching, refetch, send } = useMessageThread(threadId);
  const markThreadRead = useMarkThreadRead();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  // Clear the unread badge for this thread, and re-clear whenever a new message
  // lands while the conversation is open.
  const messageCount = data?.messages.length ?? 0;
  useEffect(() => {
    if (threadId && messageCount > 0) markThreadRead(threadId);
  }, [threadId, messageCount, markThreadRead]);

  const onSend = async () => {
    if (!body.trim()) return;
    setSending(true);
    try {
      await send(body);
      setBody("");
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't send"), e?.message ?? i18n.t("Please try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm, paddingBottom: t.spacing.xl * 2 }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
    >
      <Display raw style={{ fontSize: t.font.size.display }}>
        {data?.thread.otherName ?? "Messages"}
      </Display>
      {data?.thread.jobTitle ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {data.thread.jobTitle}
        </Text>
      ) : null}
      {isLoading ? <SkeletonList count={2} /> : null}
      {!isLoading && (data?.messages ?? []).length === 0 ? (
        <Text style={{ color: t.color.muted }}>No messages in this conversation yet.</Text>
      ) : null}
      {(data?.messages ?? []).map((message) => {
        const mine = message.sender_id === userId;
        return (
          <View
            key={message.id}
            style={{
              alignItems: mine ? (i18n.isRTL ? "flex-start" : "flex-end") : (i18n.isRTL ? "flex-end" : "flex-start"),
            }}
          >
            <View
              style={{
                maxWidth: "86%",
                backgroundColor: mine ? t.color.primaryTint : t.color.surface,
                borderColor: mine ? t.color.primary : t.color.line,
                borderWidth: 1,
                borderRadius: t.radius.lg,
                padding: t.spacing.sm,
                gap: 5,
              }}
            >
              <Text raw style={{ color: t.color.ink }}>
                {message.body}
              </Text>
              <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
                {new Date(message.created_at).toLocaleString()}
              </Text>
            </View>
          </View>
        );
      })}
      <SectionCard label="Reply" icon="message">
        <View style={{ gap: t.spacing.sm }}>
          <Input
            label="Message"
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={2000}
            placeholder="Write a message"
          />
          <Button label="Send" icon="send" loading={sending} disabled={!body.trim()} onPress={onSend} />
        </View>
      </SectionCard>
    </KeyboardFormScrollView>
  );
}
