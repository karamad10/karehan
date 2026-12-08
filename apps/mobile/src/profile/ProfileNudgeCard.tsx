import { View } from "react-native";
import { useRouter } from "expo-router";
import { Card, CompletenessRing, Button, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { computeCompleteness, pendingSections, type CompletenessInput, type CompletenessSectionKey } from "@talentsouq/shared";

// The completeness nudge: the % ring, then every pending action with the
// button that does it. It used to say "3 pending actions" and then show one,
// under a generic "Add details" button that, for a missing photo, opened the
// screen the user was already on.
const ROUTE_BY_KEY: Record<Exclude<CompletenessSectionKey, "photo">, string> = {
  experience: "/(seeker)/p-experience",
  education: "/(seeker)/p-education",
  skills: "/(seeker)/p-skills",
  headline: "/(seeker)/p-about",
  bio: "/(seeker)/p-about",
  cv: "/(seeker)/p-about",
};

/** Fits the longest action ("Add experience") at the compact button size. */
const ACTION_WIDTH = 124;

export function ProfileNudgeCard({
  input,
  onAddPhoto,
  onGuidedSetup,
}: {
  input: CompletenessInput;
  /** The photo has no screen of its own: the caller opens its picker. */
  onAddPhoto: () => void;
  /** Optional link to the step-by-step setup flow. */
  onGuidedSetup?: () => void;
}) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const router = useRouter();
  const row = isRTL ? "row-reverse" : "row";

  const pending = pendingSections(input);
  if (pending.length === 0) return null;

  return (
    <Card>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.md }}>
        <CompletenessRing percent={computeCompleteness(input)} size={68} />
        <View style={{ flex: 1, gap: 2, justifyContent: "center" }}>
          <Text raw style={{ fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
            {tr(pending.length === 1 ? "1 pending action" : "{count} pending actions", { count: pending.length })}
          </Text>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
            {tr("Complete your profile to get better matches.")}
          </Text>
        </View>
      </View>
      <View style={{ gap: t.spacing.sm, marginTop: t.spacing.sm }}>
        {pending.map((p) => (
          <View
            key={p.key}
            style={{
              flexDirection: row,
              alignItems: "center",
              gap: t.spacing.sm,
              paddingTop: t.spacing.sm,
              borderTopWidth: 1,
              borderTopColor: t.color.line,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                {tr(p.label)}
              </Text>
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
                {tr("adds {points}%", { points: p.points })}
              </Text>
            </View>
            {/* One fixed width for every row, so the buttons line up as a column. */}
            <View style={{ width: ACTION_WIDTH }}>
              <Button
                label={p.action}
                icon="add"
                size="xs"
                fill
                variant="secondary"
                onPress={() => (p.key === "photo" ? onAddPhoto() : router.push(ROUTE_BY_KEY[p.key] as never))}
              />
            </View>
          </View>
        ))}
        {onGuidedSetup ? (
          <Button label="Complete step by step" variant="ghost" size="sm" onPress={onGuidedSetup} />
        ) : null}
      </View>
    </Card>
  );
}
