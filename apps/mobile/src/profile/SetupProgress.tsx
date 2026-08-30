import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "../ui";

/**
 * Clickable step progress for the profile-setup wizard. Each segment is colored
 * by whether that step is actually complete (`done`), not merely by position —
 * so the current step is outlined and any still-incomplete steps read as faint.
 * The caption echoes the same "N left" count shown on the profile screen.
 */
export function SetupProgress({
  steps,
  index,
  onJump,
  done,
  leftCount,
}: {
  steps: { key: string; label: string }[];
  index: number;
  onJump: (i: number) => void;
  done?: boolean[];
  leftCount?: number;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 6 }}>
        {steps.map((s, i) => {
          const isDone = done?.[i];
          const isCurrent = i === index;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="button"
              accessibilityLabel={`${i18n.t(s.label)} — ${i18n.t("Step")} ${i + 1}${isDone ? " ✓" : ""}`}
              accessibilityState={{ selected: isCurrent }}
              onPress={() => onJump(i)}
              hitSlop={10}
              style={{ flex: 1, paddingVertical: 6 }}
            >
              <View
                style={{
                  height: 6,
                  borderRadius: t.radius.pill,
                  backgroundColor: isDone ? t.color.primary : isCurrent ? t.color.primaryTint : t.color.line,
                  borderWidth: isCurrent ? 1.5 : 0,
                  borderColor: t.color.primary,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
        {`${i18n.t("Step")} ${index + 1} ${i18n.t("of")} ${steps.length} · `}
        <Text raw style={{ color: t.color.primary, fontFamily: t.font.family.uiBold, fontSize: t.font.size.meta }}>
          {i18n.t(steps[index].label)}
        </Text>
        {typeof leftCount === "number" ? (
          <Text raw style={{ color: leftCount ? t.color.muted : t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
            {leftCount ? `  ·  ${leftCount} ${i18n.t("left")}` : `  ·  ${i18n.t("All set")} ✓`}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}
