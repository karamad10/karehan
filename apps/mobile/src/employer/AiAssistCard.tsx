import { useState, type ReactNode } from "react";
import { Alert, View } from "react-native";
import { aiFeatureLabel, type AiFeature } from "@talentsouq/shared";
import { Button, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useRecruiterAi } from "./useRecruiterAi";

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
}: {
  feature: AiFeature;
  run: () => Promise<T>;
  render: (result: T) => ReactNode;
  hint?: string;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const { costOf, canAfford, remaining, isGenerating } = useRecruiterAi();
  const [result, setResult] = useState<T | null>(null);

  const cost = costOf(feature);
  const busy = isGenerating === feature;

  const onPress = async () => {
    if (!canAfford(feature)) {
      Alert.alert(
        i18n.t("Not enough AI credits"),
        `${i18n.t("This needs")} ${cost} · ${remaining} ${i18n.t("left")}`,
      );
      return;
    }
    try {
      setResult(await run());
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't generate this"), e?.message ?? i18n.t("Please try again."));
    }
  };

  return (
    <SectionCard label={aiFeatureLabel(feature)} icon="ai">
      <View style={{ gap: t.spacing.sm }}>
        {hint ? (
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{hint}</Text>
        ) : null}
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {`${cost} ${cost === 1 ? i18n.t("AI credit") : i18n.t("AI credits")} · ${remaining} ${i18n.t("left")}`}
        </Text>
        <Button
          label={result ? "Regenerate" : "Generate"}
          icon="ai"
          variant={result ? "secondary" : "primary"}
          loading={busy}
          onPress={onPress}
        />
        {result ? (
          <View style={{ gap: 6, marginTop: t.spacing.xs }}>
            {render(result)}
            <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, marginTop: 4 }}>
              {i18n.t("A draft — review and edit before you use it.")}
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
  return <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: 21 }}>{children}</Text>;
}

export function Bullets({ title, items }: { title?: string; items: string[] }) {
  const t = useTheme();
  const i18n = useI18n();
  if (!items?.length) return null;
  return (
    <View style={{ gap: t.spacing.xs, marginTop: t.spacing.xs }}>
      {title ? (
        <Text raw style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
          {i18n.t(title)}
        </Text>
      ) : null}
      {items.map((item, i) => (
        <Text key={`${i}-${item.slice(0, 12)}`} raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {`· ${item}`}
        </Text>
      ))}
    </View>
  );
}
