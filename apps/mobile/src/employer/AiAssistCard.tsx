import { useState, type ReactNode } from "react";
import { Alert, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { aiFeatureLabel, type AiFeature } from "@talentsouq/shared";
import { Button, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { formatDate } from "../lib/formatDate";
import { useRecruiterAi } from "./useRecruiterAi";
import { errorText } from "../lib/userError";

/**
 * One AI Recruiter Assistant feature (spec Section 4), with its credit cost
 * shown before the user confirms — the spec's explicit requirement.
 *
 * The credit is charged server-side inside the edge function. The `canAfford`
 * check here only avoids a pointless round trip; an empty balance still fails
 * correctly if this check is stale.
 */
export function AiAssistCard<T>({
  feature,
  run,
  render,
  hint,
  copyText,
  saved,
  savedAt,
  onGenerated,
}: {
  feature: AiFeature;
  run: () => Promise<T>;
  render: (result: T) => ReactNode;
  hint?: string;
  copyText?: (result: T) => string;
  /** The draft the organization already holds, from `useAiDrafts`. */
  saved?: T | null;
  savedAt?: string;
  onGenerated?: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const { costOf, canAfford, remaining } = useRecruiterAi();
  const [result, setResult] = useState<T | null>(saved ?? null);
  const [busy, setBusy] = useState(false);

  // The stored draft arrives a moment after the screen does, so it has to be
  // adopted after the first render — but not through an effect, which would
  // paint the empty card first and then replace it. Adopted during render, the
  // card never shows "Generate" for a draft that already exists. Anything this
  // session generated is newer and wins.
  // Normalised, because `undefined` and `null` both mean "no stored draft" and
  // comparing the raw prop would differ from the stored value on every render.
  const storedDraft = saved ?? null;
  const [adopted, setAdopted] = useState(storedDraft);
  if (storedDraft !== adopted) {
    setAdopted(storedDraft);
    if (storedDraft && !result) setResult(storedDraft);
  }

  const cost = costOf(feature);

  const onPress = async () => {
    if (!canAfford(feature)) {
      Alert.alert(
        i18n.t("Not enough AI credits"),
        i18n.t("This needs {cost} · {remaining} left", { cost, remaining }),
      );
      return;
    }
    setBusy(true);
    try {
      setResult(await run());
      onGenerated?.();
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't generate this"), errorText(e, i18n.t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard label={aiFeatureLabel(feature)} icon="ai">
      <View style={{ gap: t.spacing.sm }}>
        {hint ? (
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{hint}</Text>
        ) : null}
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {i18n.t(cost === 1 ? "1 AI credit · {remaining} left" : "{cost} AI credits · {remaining} left", { cost, remaining })}
        </Text>
        <Button
          label={result ? "Regenerate" : "Generate"}
          icon="ai"
          variant={result ? "secondary" : "primary"}
          loading={busy}
          disabled={busy}
          onPress={onPress}
        />
        {result ? (
          <View style={{ gap: t.spacing.sm, marginTop: t.spacing.xs }}>
            {/* The output, set apart from the card's own copy — this is the
                thing that was paid for, not another paragraph of UI text. */}
            <View
              style={{
                backgroundColor: t.color.surface2,
                borderRadius: t.radius.md,
                padding: t.spacing.ms,
                gap: t.spacing.sm,
              }}
            >
              {render(result)}
            </View>
            {copyText ? (
              <Button
                label="Copy"
                icon="copy"
                variant="secondary"
                size="sm"
                onPress={() => Clipboard.setStringAsync(copyText(result))}
              />
            ) : null}
            <Text raw style={{ color: t.color.subtle, fontSize: t.font.size.micro }}>
              {savedAt && !busy
                ? i18n.t("Saved draft · {date} · review before you use it", { date: formatDate(savedAt, i18n.language) })
                : i18n.t("A draft — review and edit before you use it.")}
            </Text>
          </View>
        ) : null}
      </View>
    </SectionCard>
  );
}

/** Shared renderers so every generator's output looks the same. */
export function Paragraph({ children }: { children: string }) {
  const t = useTheme();
  return <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>{children}</Text>;
}

export function Bullets({
  title,
  items,
  tone = "primary",
}: {
  title?: string;
  items: string[];
  /** Strengths and gaps are different news; they should not look identical. */
  tone?: "primary" | "success" | "accent";
}) {
  const t = useTheme();
  const i18n = useI18n();
  if (!items?.length) return null;
  const dot = tone === "success" ? t.color.success : tone === "accent" ? t.color.accent : t.color.primary;
  return (
    <View style={{ gap: t.spacing.xs, marginTop: t.spacing.xs }}>
      {title ? (
        <Text raw style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
          {i18n.t(title)}
        </Text>
      ) : null}
      {items.map((item, i) => (
        <View key={`${i}-${item.slice(0, 12)}`} style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 8, alignItems: "flex-start" }}>
          <Text raw style={{ color: dot, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>•</Text>
          <Text raw style={{ flex: 1, color: t.color.ink, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>{item}</Text>
        </View>
      ))}
    </View>
  );
}
