import { useState } from "react";
import { Alert, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Button, Chip, EmptyState, Input, KeyboardFormScrollView, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import {
  useResponseManager, type ResponseMode, type ResponseTone,
} from "../../src/employer/useResponseManager";
import { errorText } from "../../src/lib/userError";
import { inAppPurchases } from "../../src/billing/purchases";

const TONES: { value: ResponseTone; label: string }[] = [
  { value: "professional", label: "Professional" },
  { value: "friendly", label: "Friendly" },
  { value: "concise", label: "Concise" },
];

function Row({
  label, sub, value, onChange, disabled,
}: {
  label: string; sub?: string; value: boolean;
  onChange?: (v: boolean) => void; disabled?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12 }}>
      <View style={{ flex: 1, paddingRight: i18n.isRTL ? 0 : 12, paddingLeft: i18n.isRTL ? 12 : 0 }}>
        <Text style={{ fontSize: t.font.size.body, color: disabled ? t.color.muted : t.color.ink }}>{label}</Text>
        {sub ? <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: t.color.primary }} />
    </View>
  );
}

/**
 * AI Response Manager settings (bundle spec 2.5) — Premium only.
 *
 * Note what `auto_send` does and does not cover: acknowledgements can send
 * themselves, conversation replies never do. That distinction is the whole
 * safety design of the feature, so the copy states it rather than leaving the
 * user to discover it.
 */
export default function ResponseManagerScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { settings, available, save, isLoading } = useResponseManager();
  const [signature, setSignature] = useState<string | null>(null);

  if (isLoading) {
    return (
      <KeyboardFormScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.screenPadding }}>
        <SkeletonList count={2} />
      </KeyboardFormScrollView>
    );
  }

  if (!available) {
    return (
      <KeyboardFormScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md }}>
        <PageTitle title="AI Response Manager" eyebrow="Premium" />
        <EmptyState
          icon="premium"
          title="Included with Premium"
          body="Draft replies to candidates and acknowledge new applications automatically."
        />
        {inAppPurchases() ? <Button label="See plans" onPress={() => router.push("/(employer)/billing")} /> : null}
      </KeyboardFormScrollView>
    );
  }

  const update = (patch: Parameters<typeof save.mutate>[0]) => {
    save.mutate(patch, {
      onError: (e) =>
        Alert.alert(
          i18n.t("Couldn't save"),
          errorText(e, i18n.t),
        ),
    });
  };

  const currentSignature = signature ?? settings.signature ?? "";

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      // The signature is the last field on the screen; without the tail padding
      // there is nothing below it to scroll, so the keyboard covered it.
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xxl * 2 }}
      bottomOffset={t.spacing.lg}
    >
      <PageTitle title="AI Response Manager" eyebrow="Premium" />

      <SectionCard label="Status" icon="ai">
        <Row
          label="Response Manager"
          sub="Draft replies to candidates from the conversation"
          value={settings.enabled}
          onChange={(v) => update({ enabled: v })}
        />
      </SectionCard>

      <SectionCard label="Applications" icon="clipboard">
        <Row
          label="Acknowledge new applications"
          sub="Confirm receipt and explain what happens next"
          value={settings.acknowledgeApplications}
          disabled={!settings.enabled}
          onChange={(v) => update({ acknowledgeApplications: v })}
        />
        <Row
          label="Send acknowledgements automatically"
          sub="Off: they wait for you to review. Conversation replies are always drafts either way."
          value={settings.mode === "auto_send"}
          disabled={!settings.enabled || !settings.acknowledgeApplications}
          onChange={(v) => update({ mode: (v ? "auto_send" : "draft") as ResponseMode })}
        />
      </SectionCard>

      <SectionCard label="Tone" icon="message">
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
          {TONES.map((tone) => (
            <Chip
              key={tone.value}
              label={i18n.t(tone.label)}
              selected={settings.tone === tone.value}
              onPress={() => update({ tone: tone.value })}
            />
          ))}
        </View>
      </SectionCard>

      <SectionCard label="Signature" icon="edit">
        <Input
          label="Sign messages with"
          value={currentSignature}
          onChangeText={setSignature}
          multiline
          maxLength={200}
          placeholder="Aisha, Talent Team"
        />
        <Button
          label="Save signature"
          variant="secondary"
          loading={save.isPending}
          onPress={() => update({ signature: currentSignature.trim() || null })}
        />
      </SectionCard>

      <Text style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
        Drafts are written from the conversation and the role. They never promise a salary, a visa or an interview — check anything sensitive before sending.
      </Text>
    </KeyboardFormScrollView>
  );
}
