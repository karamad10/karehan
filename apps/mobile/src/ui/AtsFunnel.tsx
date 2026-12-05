import { Pressable, View } from "react-native";
import { ATS_STAGES, stageLabel, type AtsFunnel as Funnel, type AtsStage } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

/**
 * The five-stage ATS pipeline (spec Section 3).
 *
 * Each bubble is tappable and deep-links into the board filtered to that stage.
 * The spec requires the final "Hired" node to always render in the positive
 * colour — `t.color.success` is fixed teal for BOTH roles by design (see
 * theme/tokens.ts), so it stays green on employer screens rather than picking
 * up the role accent.
 */
export function AtsFunnelRow({
  funnel,
  onSelect,
  selected,
}: {
  funnel: Funnel;
  onSelect?: (stage: AtsStage) => void;
  selected?: AtsStage | null;
}) {
  const t = useTheme();
  const i18n = useI18n();

  return (
    <View
      style={{
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
      }}
    >
      {ATS_STAGES.map((stage, index) => {
        const isHired = stage === "hired";
        const isSelected = selected === stage;
        const refresh = t.design === "refresh";
        // Refresh: the outcome in forest green, every stage before it in the soft orange.
        const count = funnel[stage];
        const empty = count === 0;
        // An empty stage is drawn quietly (grey, muted 0) so the stages that
        // hold people stand out instead of every box shouting the same orange.
        const bubbleColor = empty && refresh ? t.color.surface2 : isHired ? (refresh ? t.color.primary : t.color.success) : t.color.primaryTint;
        // Refresh: numbers in the main forest green on the orange stages.
        const valueColor = empty && refresh ? t.color.subtle : isHired ? t.color.onPrimary : refresh ? t.color.primary : t.color.onPrimaryTint;

        return (
          <View key={stage} style={{ flex: 1, alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", width: "100%" }}>
              {/* Connector to the previous bubble; never before the first. */}
              <View
                style={{
                  flex: 1, height: 2,
                  backgroundColor: index === 0 ? "transparent" : t.design === "refresh" ? t.color.primary : t.color.line,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${i18n.t(stageLabel(stage))}: ${count}`}
                onPress={onSelect ? () => onSelect(stage) : undefined}
                style={({ pressed }) => ({
                  width: 46, height: 46, borderRadius: t.design === "refresh" ? t.radius.md : 23,
                  backgroundColor: bubbleColor,
                  borderWidth: isSelected ? 2 : 0,
                  borderColor: t.color.ink,
                  alignItems: "center", justifyContent: "center",
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                })}
              >
                <Text raw style={{ color: valueColor, fontFamily: t.font.family.display, fontSize: t.font.size.body }}>
                  {count}
                </Text>
              </Pressable>
              <View
                style={{
                  flex: 1, height: 2,
                  backgroundColor: index === ATS_STAGES.length - 1 ? "transparent" : t.design === "refresh" ? t.color.primary : t.color.line,
                }}
              />
            </View>
            <Text
              raw
              numberOfLines={2}
              style={{
                marginTop: t.spacing.sm, textAlign: "center",
                fontSize: t.font.size.micro, lineHeight: t.font.line.micro,
                color: isSelected ? t.color.ink : t.color.muted,
                fontFamily: t.font.family.uiBold,
              }}
            >
              {i18n.t(stageLabel(stage))}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
