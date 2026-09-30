import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

export type Step = { key: string; label: string };

/**
 * The app's one step indicator: a segment per step, the current one outlined,
 * completed ones filled, plus a "Step 2 of 5 · Where and pay" caption.
 *
 * Lifted out of `src/profile/SetupProgress` when the job form became a wizard
 * too, so the two long forms in the app move through their steps in visibly the
 * same way rather than inventing a second vocabulary for the same idea.
 *
 * Every segment is a jump target: the caption says where you are, but the bar
 * is how you go back three steps to fix a typo without tapping Back three
 * times. `canJump` lets a form refuse a forward jump it has not validated yet.
 */
export function StepProgress({
  steps,
  index,
  onJump,
  done,
  caption,
  canJump,
}: {
  steps: Step[];
  index: number;
  onJump: (i: number) => void;
  done?: boolean[];
  /** Appended after the step name, e.g. "3 left". */
  caption?: string;
  canJump?: (i: number) => boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ gap: t.spacing.sm }}>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 6 }}>
        {steps.map((s, i) => {
          const isDone = done?.[i];
          const isCurrent = i === index;
          const allowed = canJump ? canJump(i) : true;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="button"
              accessibilityLabel={`${i18n.t(s.label)} — ${i18n.t("Step {n}", { n: i + 1 })}${isDone ? " ✓" : ""}`}
              accessibilityState={{ selected: isCurrent, disabled: !allowed }}
              disabled={!allowed}
              onPress={() => onJump(i)}
              // The bar itself is 6pt; the padding is what makes each segment a
              // real target rather than a hairline you have to hit exactly.
              hitSlop={10}
              style={{ flex: 1, paddingVertical: 10 }}
            >
              <View
                style={{
                  // The current step is TALLER, not merely a different colour.
                  // Colour alone stopped working the moment every step was
                  // complete: on the last step of a filled-in form all five
                  // segments were solid brand and there was no way to tell
                  // where you were. Height survives that, and survives
                  // greyscale and colour blindness with it.
                  height: isCurrent ? 10 : 6,
                  marginTop: isCurrent ? 0 : 2,
                  borderRadius: t.radius.xs,
                  backgroundColor: isCurrent
                    ? t.color.primary
                    : isDone
                      ? t.color.primaryTint
                      : t.color.line,
                  // A done-but-not-current step keeps a brand outline, so
                  // "visited" still reads differently from "not yet reached".
                  borderWidth: !isCurrent && isDone ? 1 : 0,
                  borderColor: t.color.primary,
                  opacity: allowed ? 1 : 0.6,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
        {`${i18n.t("Step {n} of {total}", { n: index + 1, total: steps.length })} · `}
        <Text raw style={{ color: t.color.primary, fontFamily: t.font.family.uiBold, fontSize: t.font.size.meta }}>
          {i18n.t(steps[index].label)}
        </Text>
        {caption ? (
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
            {`  ·  ${caption}`}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}
