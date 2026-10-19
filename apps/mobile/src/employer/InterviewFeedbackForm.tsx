import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Button, Chip, Input, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useInterviewFeedback, type InterviewFeedback } from "./useInterviews";
import { errorText } from "../lib/userError";

const RECOMMENDATIONS: { value: NonNullable<InterviewFeedback["recommendation"]>; label: string }[] = [
  { value: "strong_yes", label: "Strong yes" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "strong_no", label: "Strong no" },
];

/**
 * Candidate evaluation form (spec Section 5, "Interview Feedback" and
 * "Candidate Evaluation Forms").
 *
 * Stored in `interview_feedback`, which the candidate cannot read — the
 * separate table is what keeps an evaluation invisible to its subject.
 */
export function InterviewFeedbackForm({ interviewId }: { interviewId: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const { feedback, save } = useInterviewFeedback(interviewId);

  // null = untouched, so the saved value shows through; any object = the user
  // is editing. Deriving the displayed value this way needs no effect to seed.
  const [draft, setDraft] = useState<InterviewFeedback | null>(null);
  const [saving, setSaving] = useState(false);

  const value = draft ?? feedback;
  const patch = (p: Partial<InterviewFeedback>) => setDraft({ ...value, ...p });

  const onSave = async () => {
    setSaving(true);
    try {
      await save(value);
      Alert.alert(i18n.t("Feedback saved"), i18n.t("Only your team can see this."));
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't save the feedback"), errorText(e, i18n.t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard label="Interview feedback" icon="clipboard">
      <View style={{ gap: t.spacing.sm }}>
        <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{i18n.t("Rating")}</Text>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 7 }}>
          {[1, 2, 3, 4, 5].map((n) => {
            const selected = value.rating === n;
            return (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={`${n}`}
                accessibilityState={{ selected }}
                onPress={() => patch({ rating: selected ? null : n })}
                style={{
                  width: 40, height: 40, borderRadius: t.radius.md,
                  alignItems: "center", justifyContent: "center",
                  borderWidth: 1,
                  borderColor: selected ? t.color.primary : t.color.line,
                  backgroundColor: selected ? t.color.primaryTint : "transparent",
                }}
              >
                <Text raw style={{ fontFamily: t.font.family.uiBold, color: selected ? t.color.onPrimaryTint : t.color.muted }}>
                  {n}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{i18n.t("Recommendation")}</Text>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
          {RECOMMENDATIONS.map((r) => {
            const selected = value.recommendation === r.value;
            return (
              <Chip
                key={r.value}
                label={i18n.t(r.label)}
                selected={selected}
                onPress={() => patch({ recommendation: selected ? null : r.value })}
              />
            );
          })}
        </View>

        <Input
          label="Strengths"
          value={value.strengths ?? ""}
          onChangeText={(v) => patch({ strengths: v })}
          multiline
          maxLength={5000}
          placeholder="What they did well…"
        />
        <Input
          label="Concerns"
          value={value.concerns ?? ""}
          onChangeText={(v) => patch({ concerns: v })}
          multiline
          maxLength={5000}
          placeholder="What gave you pause…"
        />
        <Input
          label="Notes"
          value={value.body ?? ""}
          onChangeText={(v) => patch({ body: v })}
          multiline
          maxLength={5000}
          placeholder="Anything else worth recording…"
        />
        <Button label="Save feedback" icon="check" loading={saving} onPress={onSave} />
      </View>
    </SectionCard>
  );
}
