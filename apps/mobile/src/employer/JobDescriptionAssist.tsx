import { Alert, View } from "react-native";
import { AI_FEATURE_COST } from "@talentsouq/shared";
import { Button, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useRecruiterAi } from "./useRecruiterAi";
import { errorText } from "../lib/userError";

/**
 * Job Description Generator (spec Section 4).
 *
 * Drafts straight into the form the employer is already filling in, rather than
 * into a preview they then have to copy — the point is to save typing. It only
 * ever writes `title` (when empty) and `description`, never the structured
 * fields the employer has deliberately set.
 */
export function JobDescriptionAssist({
  title,
  employmentType,
  location,
  seniority,
  onDraft,
}: {
  title: string;
  employmentType?: string;
  location?: string;
  seniority?: string | null;
  onDraft: (draft: { title: string; description: string }) => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const { generateJobDescription, isGenerating, remaining, canAfford } = useRecruiterAi();

  const cost = AI_FEATURE_COST.job_description;
  const busy = isGenerating === "job_description";

  const onGenerate = async () => {
    if (!title.trim()) {
      Alert.alert(i18n.t("Add a job title first"), i18n.t("The title is what the draft is built from."));
      return;
    }
    if (!canAfford("job_description")) {
      Alert.alert(
        i18n.t("Not enough AI credits"),
        i18n.t("This needs {cost} · {remaining} left", { cost, remaining }),
      );
      return;
    }
    try {
      const draft = await generateJobDescription({
        title: title.trim(),
        employment_type: employmentType,
        location,
        seniority: seniority ?? undefined,
      });
      // Fold the structured lists into the single description field the form
      // actually has, so nothing the model produced is silently dropped.
      const description = [
        draft.description,
        draft.responsibilities?.length
          ? `\n${i18n.t("Responsibilities")}\n` + draft.responsibilities.map((r) => `· ${r}`).join("\n")
          : "",
        draft.requirements?.length
          ? `\n${i18n.t("Requirements")}\n` + draft.requirements.map((r) => `· ${r}`).join("\n")
          : "",
        draft.nice_to_have?.length
          ? `\n${i18n.t("Nice to have")}\n` + draft.nice_to_have.map((r) => `· ${r}`).join("\n")
          : "",
      ].filter(Boolean).join("\n").trim();

      onDraft({ title: draft.title, description });
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't write the description"), errorText(e, i18n.t));
    }
  };

  return (
    <SectionCard label="Job description generator" icon="ai">
      <View style={{ gap: t.spacing.sm }}>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {"Drafts a description from the title and details above. It replaces what's in the description field, so generate before you write."}
        </Text>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {i18n.t(cost === 1 ? "1 AI credit · {remaining} left" : "{cost} AI credits · {remaining} left", { cost, remaining })}
        </Text>
        <Button label="Write a draft" icon="ai" variant="secondary" loading={busy} onPress={onGenerate} />
      </View>
    </SectionCard>
  );
}
