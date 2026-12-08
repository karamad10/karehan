import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Card, CompletenessRing, Button, Icon, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { COMPLETENESS_SECTION_COUNT, computeCompleteness, pendingSections, type CompletenessInput, type CompletenessSectionKey } from "@talentsouq/shared";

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
  const open = (key: CompletenessSectionKey) => (key === "photo" ? onAddPhoto() : router.push(ROUTE_BY_KEY[key] as never));

  if (t.design === "refresh") {
    return <ProfileChecklist pending={pending} onOpen={open} onGuidedSetup={onGuidedSetup} />;
  }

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
                onPress={() => open(p.key)}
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

/** Size of a timeline node, and the width of the column the line runs down. */
const NODE = 14;
const RAIL = NODE;

/**
 * Refresh: the pending steps as a timeline instead of a card of buttons.
 * Each step is a row you tap; the first (biggest) one is marked Next, and the
 * line ends at the goal, a complete profile. The line is drawn per row (above
 * and below each node) so it stays joined whatever height a row wraps to.
 */
function ProfileChecklist({
  pending,
  onOpen,
  onGuidedSetup,
}: {
  pending: ReturnType<typeof pendingSections>;
  onOpen: (key: CompletenessSectionKey) => void;
  onGuidedSetup?: () => void;
}) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const row = isRTL ? "row-reverse" : "row";
  const textAlign = isRTL ? "right" : "left";
  const done = COMPLETENESS_SECTION_COUNT - pending.length;
  const line = t.color.accent;
  // Rows: top padding, then the title line; the node sits centred on that line.
  const padTop = t.spacing.ms;
  const nodeTop = padTop + (t.font.line.title - NODE) / 2;

  const rail = (first: boolean, last: boolean, filled: boolean) => (
    <View style={{ width: RAIL, alignItems: "center", alignSelf: "stretch" }}>
      <View style={{ width: 1.5, height: nodeTop, backgroundColor: first ? "transparent" : line }} />
      <View
        style={{
          width: NODE,
          height: NODE,
          borderRadius: t.radius.xs,
          borderWidth: 1.5,
          borderColor: line,
          backgroundColor: filled ? line : t.color.paper,
        }}
      />
      <View style={{ width: 1.5, flex: 1, backgroundColor: last ? "transparent" : line }} />
    </View>
  );

  return (
    <View style={{ gap: t.spacing.sm }}>
      <View>
        {pending.map((p, i) => (
          <Pressable
            key={p.key}
            accessibilityRole="button"
            accessibilityLabel={`${tr(p.label)}, ${tr("adds {points}%", { points: p.points })}`}
            onPress={() => onOpen(p.key)}
            style={({ pressed }) => ({ flexDirection: row, gap: t.spacing.ms, opacity: pressed ? 0.6 : 1 })}
          >
            {rail(i === 0, false, i === 0)}
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: row,
                alignItems: "center",
                gap: t.spacing.sm,
                paddingTop: padTop,
                paddingBottom: t.spacing.ms,
                borderBottomWidth: 1,
                borderBottomColor: t.color.line,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2, alignItems: isRTL ? "flex-end" : "flex-start" }}>
                <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm, flexWrap: "wrap" }}>
                  <Text
                    raw
                    style={{
                      color: t.color.ink,
                      fontSize: t.font.size.title,
                      lineHeight: t.font.line.title,
                      fontFamily: i === 0 ? t.font.family.uiBold : t.font.family.uiMedium,
                      textAlign,
                    }}
                  >
                    {tr(p.label)}
                  </Text>
                  {i === 0 ? (
                    <View style={{ backgroundColor: t.color.accentDeep, borderRadius: t.radius.xs, paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text raw style={{ color: "#FFFFFF", fontSize: t.font.size.micro, lineHeight: t.font.line.micro, fontFamily: t.font.family.uiBold }}>
                        {tr("Next")}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
                  {tr("adds {points}%", { points: p.points })}
                </Text>
              </View>
              <Icon name="next" size={t.icon.sm} color={t.color.subtle} />
            </View>
          </Pressable>
        ))}

        {/* The goal: where the line ends. */}
        <View style={{ flexDirection: row, gap: t.spacing.ms }}>
          {rail(false, true, false)}
          <Text
            raw
            style={{
              flex: 1,
              paddingTop: padTop,
              paddingBottom: t.spacing.xs,
              color: t.color.muted,
              fontSize: t.font.size.title,
              lineHeight: t.font.line.title,
              textAlign,
            }}
          >
            {`${done}/${COMPLETENESS_SECTION_COUNT} · ${tr("Profile complete")}`}
          </Text>
        </View>
      </View>

      {onGuidedSetup ? (
        <Pressable
          accessibilityRole="button"
          onPress={onGuidedSetup}
          hitSlop={8}
          style={({ pressed }) => ({
            alignSelf: "center",
            flexDirection: row,
            alignItems: "center",
            gap: 6,
            minHeight: 44,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text raw style={{ color: t.color.primary, fontSize: t.font.size.body, lineHeight: t.font.line.body, fontFamily: t.font.family.uiBold }}>
            {tr("Finish setup")}
          </Text>
          <Icon name="next" size={t.icon.sm} color={t.color.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}
