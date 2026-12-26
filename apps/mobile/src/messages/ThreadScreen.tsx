import { useEffect, useState } from "react";
import { Alert, RefreshControl, View } from "react-native";
import { quotaError } from "../lib/functionError";
import { errorText } from "../lib/userError";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, Display, Input, KeyboardFormScrollView, SectionCard, SkeletonList, Text } from "../ui";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import { DATE_TIME, formatDate } from "../lib/formatDate";
import { useTheme } from "../theme/useTheme";
import {
  threadTargetFromParams,
  useMarkThreadRead,
  useMessageThread,
  useResolveThread,
} from "./useMessages";
import { useResponseManager } from "../employer/useResponseManager";
import { SafetyMenu } from "../safety/SafetyMenu";

export function ThreadScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const { userId } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{
    threadId?: string;
    postId?: string;
    applicationId?: string;
    profileId?: string;
    /** Who the conversation is with, for the header before the thread exists. */
    title?: string;
  }>();

  // A thread opened from the inbox arrives with its id. One opened from a
  // "Message" button arrives with only the subject, and gets an id the moment
  // the first message is sent — see `onSend`.
  const [createdThreadId, setCreatedThreadId] = useState<string | undefined>();
  const threadId = params.threadId ?? createdThreadId;
  const target = threadTargetFromParams(params);

  const { data, isLoading, isRefetching, refetch, send } = useMessageThread(threadId);
  const resolveThread = useResolveThread();
  const markThreadRead = useMarkThreadRead();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const responseManager = useResponseManager();

  // Clear the unread badge for this thread, and re-clear whenever a new message
  // lands while the conversation is open.
  const messageCount = data?.messages.length ?? 0;
  useEffect(() => {
    if (threadId && messageCount > 0) markThreadRead(threadId);
  }, [threadId, messageCount, markThreadRead]);

  // The conversation screen is a tab route, so it stays mounted and is reused
  // for the next thread you open. Without this the half-written reply to one
  // person followed you into someone else's conversation, and a thread created
  // for one subject would be posted to for the next.
  //
  // Reset during render rather than in an effect: an effect would let one frame
  // of the previous conversation's draft paint first.
  const identity = params.threadId ?? params.postId ?? params.applicationId ?? params.profileId;
  const [shownIdentity, setShownIdentity] = useState(identity);
  if (identity !== shownIdentity) {
    setShownIdentity(identity);
    setBody("");
    setSending(false);
    setCreatedThreadId(undefined);
  }

  const onSend = async () => {
    if (!body.trim() || sending) return;
    setSending(true);
    try {
      let id = threadId;
      if (!id) {
        if (!target) throw new Error(i18n.t("This conversation is no longer available."));
        id = await resolveThread(target);
        setCreatedThreadId(id);
      }
      await send(body, id);
      setBody("");
    } catch (e: any) {
      // Reaching a candidate spends an outreach credit, charged by a trigger on
      // thread creation — so running out surfaces here as a raw Postgres
      // message unless it is translated.
      Alert.alert(
        i18n.t("Couldn't send"),
        errorText(quotaError(e) ?? e, i18n.t),
      );
    } finally {
      setSending(false);
    }
  };

  // Only a thread that exists can be empty. Before the first send there is
  // nothing to have loaded, so saying "no messages yet" there is just noise.
  const showEmptyNote = !!threadId && !isLoading && messageCount === 0;

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.sm, paddingBottom: t.spacing.xl * 2 }}
      refreshControl={
        threadId
          ? <RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />
          : undefined
      }
    >
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.sm }}>
        <Display raw style={{ flex: 1, fontSize: t.font.size.display }}>
          {data?.thread
            ? data.thread.otherNameIsFallback ? i18n.t(data.thread.otherName) : data.thread.otherName
            : params.title ?? i18n.t("Messages")}
        </Display>
        {/* Report the conversation or block the other person (guideline 1.2).
            A block hides the thread, so leave it once it's done. */}
        {data?.thread && threadId ? (
          <SafetyMenu
            target={{ type: "thread", id: threadId }}
            user={{ id: data.thread.otherId, name: data.thread.otherNameIsFallback ? null : data.thread.otherName }}
            onBlocked={() => (router.canGoBack() ? router.back() : undefined)}
          />
        ) : null}
      </View>
      {data?.thread.jobTitle ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {data.thread.jobTitle}
        </Text>
      ) : null}
      {threadId && isLoading ? <SkeletonList count={2} /> : null}
      {showEmptyNote ? (
        <Text style={{ color: t.color.muted }}>No messages in this conversation yet.</Text>
      ) : null}
      {!threadId ? (
        <Text style={{ color: t.color.muted }}>
          Send the first message to start this conversation.
        </Text>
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
              <Text raw style={{ color: mine ? t.color.onPrimaryTint : t.color.muted, fontSize: t.font.size.micro }}>
                {formatDate(message.created_at, i18n.language, DATE_TIME)}
              </Text>
            </View>
          </View>
        );
      })}
      <SectionCard label="Reply" icon="message">
        <View style={{ gap: t.spacing.sm }}>
          <Input
            testID="thread-message"
            label="Message"
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={2000}
            placeholder="Write a message"
          />
          {/* Premium's AI Response Manager. It fills the composer and never
              sends: the recruiter still reads, edits and presses Send. Hidden
              entirely on lower tiers rather than shown locked, because the
              composer is a working surface, not a place to sell. */}
          {responseManager.available && responseManager.settings.enabled && threadId ? (
            <Button
              label="Suggest a reply"
              icon="ai"
              variant="secondary"
              loading={responseManager.suggesting}
              disabled={sending}
              onPress={async () => {
                try {
                  const suggestion = await responseManager.suggestReply(threadId);
                  setBody(suggestion.reply);
                  if (suggestion.needsHuman) {
                    Alert.alert(
                      i18n.t("Check this one before sending"),
                      i18n.t("The candidate asked something the draft couldn't answer from the conversation."),
                    );
                  }
                } catch (e) {
                  Alert.alert(
                    i18n.t("Couldn't draft a reply"),
                    errorText(e, i18n.t),
                  );
                }
              }}
            />
          ) : null}
          <Button label="Send" icon="send" loading={sending} disabled={!body.trim()} onPress={onSend} />
        </View>
      </SectionCard>
    </KeyboardFormScrollView>
  );
}
