import { useState } from "react";
import { Pressable, View } from "react-native";
import { Card, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useFeedback } from "../feedback/useFeedback";

/**
 * "Do you find your applied-job status information helpful? Yes / No"
 * Hides once answered (or after a thank-you). Stored in app_feedback.
 */
export function ApplyStatusFeedback({ topic }: { topic: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const { answered, isLoading, submit } = useFeedback(topic);
  const [justAnswered, setJustAnswered] = useState(false);

  if (isLoading || answered) return null;

  const onAnswer = async (helpful: boolean) => {
    setJustAnswered(true);
    try {
      await submit(helpful);
    } catch {
      setJustAnswered(false);
    }
  };

  if (justAnswered) {
    return (
      <Card style={{ alignItems: "center", gap: 4 }}>
        <Text style={{ fontFamily: t.font.family.uiBold }}>{i18n.t("Thanks for your feedback!")}</Text>
      </Card>
    );
  }

  const choice = (label: string, helpful: boolean) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => onAnswer(helpful)}
      style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: t.spacing.lg, borderRadius: t.radius.chip, borderWidth: 1, borderColor: t.color.fieldBorder }}
    >
      <Text style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{i18n.t(label)}</Text>
    </Pressable>
  );

  return (
    <Card style={{ alignItems: "center", gap: t.spacing.sm, marginTop: t.spacing.sm }}>
      <Text style={{ fontFamily: t.font.family.uiBold, textAlign: "center" }}>
        {i18n.t("Do you find your applied job status information helpful?")}
      </Text>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.md }}>
        {choice("Yes", true)}
        {choice("No", false)}
      </View>
      <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, textAlign: "center" }}>
        {i18n.t("Give us your feedback to help us improve apply status.")}
      </Text>
    </Card>
  );
}
