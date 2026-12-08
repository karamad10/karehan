import { useState } from "react";
import { Alert, Linking, Pressable, RefreshControl, View } from "react-native";
import {
  ASSESSMENT_KINDS, assessmentKindLabel, assessmentStatusLabel, type AssessmentKind,
} from "@talentsouq/shared";
import {
  Button, Chip, EmptyState, ErrorState, Icon, IconButton, Input, KeyboardFormScrollView, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useOrganization } from "../../src/employer/useOrganization";
import { useAssessmentTemplates, useAssessments } from "../../src/employer/useAssessments";
import { errorText } from "../../src/lib/userError";

/**
 * Assessment Center (spec Section 6).
 *
 * Provider-agnostic by decision: a template points at whatever URL the vendor
 * gives, `{token}` is replaced with the assessment id, and the vendor calls the
 * webhook back with a result. No vendor SDK is bundled, so adding TestGorilla
 * or HackerRank later is a row in this screen, not a release.
 */
export default function Assessments() {
  const t = useTheme();
  const i18n = useI18n();
  const { allows } = useOrganization();
  const templates = useAssessmentTemplates();
  const sent = useAssessments();

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("");
  const [launchUrl, setLaunchUrl] = useState("");
  const [kind, setKind] = useState<AssessmentKind>("technical");
  const [saving, setSaving] = useState(false);

  const canManage = allows("assessments.manage");

  if (templates.isLoading) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><SkeletonList count={3} /></View>;
  if (templates.isError) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><ErrorState onRetry={templates.refetch} /></View>;

  const onCreate = async () => {
    if (!name.trim() || !provider.trim()) {
      Alert.alert(i18n.t("Missing details"), i18n.t("Give the assessment a name and a provider."));
      return;
    }
    if (!/^https:\/\//i.test(launchUrl.trim())) {
      Alert.alert(i18n.t("Check the link"), i18n.t("The launch link must start with https://"));
      return;
    }
    setSaving(true);
    try {
      await templates.createTemplate({
        name: name.trim(), provider: provider.trim(), launch_url: launchUrl.trim(), kind,
      });
      setName(""); setProvider(""); setLaunchUrl(""); setShowForm(false);
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't save the assessment"), errorText(e, i18n.t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md }}
      refreshControl={
        <RefreshControl
          tintColor={t.color.primary}
          refreshing={templates.isRefetching || sent.isRefetching}
          onRefresh={() => { templates.refetch(); sent.refetch(); }}
        />
      }
    >
      <PageTitle title="Assessment center" eyebrow="Assess" />

      <SectionCard
        label="Your assessments"
        icon="clipboard"
        action={canManage ? (showForm ? "Cancel" : "Add") : undefined}
        onAction={canManage ? () => setShowForm((v) => !v) : undefined}
      >
        {templates.templates.length === 0 && !showForm ? (
          <EmptyState
            icon="clipboard"
            title="No assessments set up"
            body="Add the link your assessment provider gives you, then send it to candidates from their profile."
          />
        ) : null}
        <View style={{ gap: 2 }}>
          {templates.templates.map((tpl) => (
            <View
              key={tpl.id}
              style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 9 }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text raw numberOfLines={1} style={{ fontSize: t.font.size.body, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
                  {tpl.name}
                </Text>
                <Text raw numberOfLines={1} style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                  {i18n.t(assessmentKindLabel(tpl.kind))} · {tpl.provider}
                </Text>
              </View>
              {canManage ? (
                <IconButton
                  icon="trash"
                  label="Remove"
                  tone="danger"
                  onPress={() => templates.removeTemplate(tpl.id).catch(() =>
                    Alert.alert(i18n.t("Couldn't remove it"), i18n.t("Please try again.")))}
                />
              ) : null}
            </View>
          ))}
        </View>

        {showForm ? (
          <View style={{ gap: t.spacing.sm, marginTop: t.spacing.sm }}>
            <Input label="Name" value={name} onChangeText={setName} placeholder="Senior Developer test" />
            <Input label="Provider" value={provider} onChangeText={setProvider} placeholder="TestGorilla" />
            <Input
              label="Launch link"
              value={launchUrl}
              onChangeText={setLaunchUrl}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://provider.com/take/{token}"
            />
            <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
              {i18n.t("Put {token} where the provider expects the candidate's reference. We replace it when you send.")}
            </Text>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
              {ASSESSMENT_KINDS.map((k) => {
                return (
                  <Chip
                    key={k}
                    label={i18n.t(assessmentKindLabel(k))}
                    selected={kind === k}
                    onPress={() => setKind(k)}
                  />
                );
              })}
            </View>
            <Button label="Save assessment" icon="check" loading={saving} onPress={onCreate} />
          </View>
        ) : null}
      </SectionCard>

      <SectionCard label="Sent" count={sent.assessments.length} icon="send">
        {sent.assessments.length === 0 ? (
          <EmptyState icon="send" title="Nothing sent yet" body="Send an assessment from an applicant's profile." />
        ) : null}
        <View style={{ gap: 2 }}>
          {sent.assessments.map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole={a.result_url ? "button" : undefined}
              disabled={!a.result_url}
              onPress={() => { if (a.result_url) Linking.openURL(a.result_url).catch(() => {}); }}
              style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 9 }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text raw numberOfLines={1} style={{ fontSize: t.font.size.meta, color: t.color.ink }}>
                  {a.candidate_name ?? i18n.t("Candidate")}
                </Text>
                <Text raw numberOfLines={1} style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                  {a.template_name ?? i18n.t("Assessment")} · {i18n.t(assessmentStatusLabel(a.status))}
                  {a.score != null ? ` · ${a.score}${a.max_score != null ? `/${a.max_score}` : ""}` : ""}
                </Text>
              </View>
              {a.result_url ? <Icon name="next" size={t.icon.xs} color={t.color.primary} /> : null}
            </Pressable>
          ))}
        </View>
      </SectionCard>
    </KeyboardFormScrollView>
  );
}
