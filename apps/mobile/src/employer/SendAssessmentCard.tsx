import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { assessmentKindLabel, assessmentStatusLabel } from "@talentsouq/shared";
import { Button, Icon, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useOrganization } from "./useOrganization";
import { useAssessmentTemplates, useAssessments } from "./useAssessments";
import { errorText } from "../lib/userError";

/**
 * Send an assessment to one candidate (spec Section 6).
 *
 * The handoff is provider-agnostic: we record the row, build the launch URL
 * from the template, and open it. `buildLaunchUrl` returns null for a template
 * whose URL is unusable, and we surface that rather than opening nothing.
 */
export function SendAssessmentCard({
  applicationId,
  seekerId,
}: {
  applicationId: string;
  seekerId: string;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { allows } = useOrganization();
  const { templates } = useAssessmentTemplates();
  const { assessments, send } = useAssessments(applicationId);
  const [sendingId, setSendingId] = useState<string | null>(null);

  if (!allows("assessments.manage")) return null;

  const onSend = async (templateId: string) => {
    const template = templates.find((x) => x.id === templateId);
    if (!template) return;
    setSendingId(templateId);
    try {
      const { launchUrl } = await send({ template, seekerId, applicationId });
      if (!launchUrl) {
        Alert.alert(
          i18n.t("Assessment recorded"),
          i18n.t("The provider link on this assessment isn't a valid https address, so there's nothing to open. Fix it in the Assessment Center."),
        );
        return;
      }
      const ok = await Linking.canOpenURL(launchUrl).catch(() => false);
      if (!ok) {
        Alert.alert(i18n.t("Can't open the provider"), i18n.t("Check the launch link in the Assessment Center."));
        return;
      }
      Linking.openURL(launchUrl).catch(() => {});
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't send the assessment"), errorText(e, i18n.t));
    } finally {
      setSendingId(null);
    }
  };

  return (
    <SectionCard
      label="Assessments"
      icon="clipboard"
      action="Manage"
      onAction={() => router.push("/(employer)/assessments")}
    >
      <View style={{ gap: t.spacing.sm }}>
        {assessments.length ? (
          <View style={{ gap: 2 }}>
            {assessments.map((a) => (
              <View
                key={a.id}
                style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 8, paddingVertical: 5 }}
              >
                <Icon name="clipboard" size={t.icon.xs} color={t.color.muted} />
                <Text raw numberOfLines={1} style={{ flex: 1, fontSize: t.font.size.meta, color: t.color.ink }}>
                  {a.template_name ?? i18n.t("Assessment")}
                </Text>
                <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                  {i18n.t(assessmentStatusLabel(a.status))}
                  {a.score != null ? ` · ${a.score}${a.max_score != null ? `/${a.max_score}` : ""}` : ""}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {templates.length === 0 ? (
          <>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
              No assessments set up yet.
            </Text>
            <Button
              label="Set up assessments"
              icon="clipboard"
              variant="secondary"
              onPress={() => router.push("/(employer)/assessments")}
            />
          </>
        ) : (
          <>
            <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
              {i18n.t("Send an assessment")}
            </Text>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
              {templates.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  accessibilityRole="button"
                  disabled={!!sendingId}
                  onPress={() => onSend(tpl.id)}
                  style={{
                    minHeight: 44, justifyContent: "center",
                    paddingVertical: t.spacing.sm, paddingHorizontal: t.spacing.ms,
                    borderRadius: t.radius.chip, borderWidth: 1,
                    borderColor: t.color.line, opacity: sendingId && sendingId !== tpl.id ? 0.5 : 1,
                  }}
                >
                  {sendingId === tpl.id ? <ActivityIndicator color={t.color.primary} /> : <><Text raw style={{ fontSize: t.font.size.meta, color: t.color.primary }}>{tpl.name}</Text><Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{i18n.t(assessmentKindLabel(tpl.kind))}</Text></>}
                </Pressable>
              ))}
            </View>
          </>
        )}
      </View>
    </SectionCard>
  );
}
