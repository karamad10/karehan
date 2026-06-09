import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Display, Text } from "../ui";
import { useConversation } from "./useConversation";

export function Conversation({
  applicationId,
  peerName,
  subtitle,
}: {
  applicationId: string;
  peerName?: string;
  subtitle?: string;
}) {
  const t = useTheme();
  const { messages, isLoading, send, uid } = useConversation(applicationId);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const onSend = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    const { error } = await send(draft);
    setSending(false);
    if (!error) setDraft("");
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.color.paper }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={{ padding: t.spacing.md, borderBottomWidth: 1, borderBottomColor: t.color.line }}>
        <Display style={{ fontSize: 20 }}>{peerName ?? "Conversation"}</Display>
        {subtitle ? <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{subtitle}</Text> : null}
      </View>

      <ScrollView
        ref={scrollRef}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: t.spacing.md, gap: 8 }}
      >
        {isLoading ? <Text style={{ color: t.color.muted }}>Loading…</Text> : null}
        {!isLoading && messages.length === 0 ? (
          <Text style={{ color: t.color.muted, textAlign: "center", marginTop: 24 }}>No messages yet. Say hello 👋</Text>
        ) : null}
        {messages.map((m) => {
          const mine = m.sender_id === uid;
          return (
            <View
              key={m.id}
              style={{
                alignSelf: mine ? "flex-end" : "flex-start",
                maxWidth: "82%",
                backgroundColor: mine ? t.color.emerald : t.color.surface,
                borderColor: t.color.line,
                borderWidth: mine ? 0 : 1,
                borderRadius: 16,
                paddingVertical: 9,
                paddingHorizontal: 13,
              }}
            >
              <Text style={{ color: mine ? "#fff" : t.color.ink }}>{m.body}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 8,
          padding: t.spacing.sm,
          borderTopWidth: 1,
          borderTopColor: t.color.line,
        }}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Message…"
          placeholderTextColor={t.color.muted}
          multiline
          style={{
            flex: 1,
            maxHeight: 120,
            borderWidth: 1,
            borderColor: t.color.border,
            borderRadius: t.radius.md,
            paddingHorizontal: 12,
            paddingVertical: 8,
            backgroundColor: t.color.surface,
            color: t.color.ink,
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          onPress={onSend}
          disabled={!draft.trim() || sending}
          style={{
            backgroundColor: draft.trim() ? t.color.emerald : t.color.border,
            borderRadius: t.radius.md,
            paddingVertical: 10,
            paddingHorizontal: 16,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
