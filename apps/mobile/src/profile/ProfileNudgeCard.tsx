import { View } from "react-native";
import { useRouter } from "expo-router";
import { Card, CompletenessRing, Button, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { computeCompleteness, pendingSections, type CompletenessInput, type CompletenessSectionKey } from "@talentsouq/shared";

// Naukrigulf-style completeness nudge: the % ring + the single highest-impact
// pending action ("Add work experience — adds 20%") with a deep link to it.
// Renders nothing when the profile is complete.
const ROUTE_BY_KEY: Record<CompletenessSectionKey, string> = {
  experience: "/(seeker)/p-experience",
  education: "/(seeker)/p-education",
  skills: "/(seeker)/p-skills",
  headline: "/(seeker)/p-about",
  bio: "/(seeker)/p-about",
  cv: "/(seeker)/p-about",
  photo: "/(seeker)/profile",
};

export function ProfileNudgeCard({ input }: { input: CompletenessInput }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const router = useRouter();

  const pending = pendingSections(input);
  if (pending.length === 0) return null;
  const top = pending[0];

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: t.spacing.md }}>
        <CompletenessRing percent={computeCompleteness(input)} size={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
            {tr(pending.length === 1 ? "1 pending action" : "{count} pending actions", { count: pending.length })}
          </Text>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {tr(top.label)} · {tr("adds {points}%", { points: top.points })}
          </Text>
        </View>
      </View>
      <View style={{ marginTop: t.spacing.sm }}>
        <Button
          label="Add details"
          icon="add"
          size="sm"
          onPress={() => router.push(ROUTE_BY_KEY[top.key] as never)}
        />
      </View>
    </Card>
  );
}
