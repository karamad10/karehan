import { useRef } from "react";
import { Modal, Platform, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export type SheetAction = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  destructive?: boolean;
};

// Simple bottom-sheet action list (audit #10). Tap the scrim or an action to
// dismiss; the action runs after close.
//
// "After close" matters. The action used to run in the same tick as close, and
// iOS refuses to present a view controller while a modal is still animating
// away: "Take photo" and "Choose from library" opened nothing at all, which is
// the profile-photo bug testers reported. iOS now runs the action from
// onDismiss, once the sheet is gone; Android, which has no such rule and no
// onDismiss, after the fade.
const ANDROID_FADE_MS = 250;
/** iOS backstop: if onDismiss never arrives (it can be skipped when the parent unmounts the sheet), run anyway. */
const IOS_FALLBACK_MS = 700;
export function Sheet({
  visible,
  onClose,
  title,
  actions,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  actions: SheetAction[];
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { isRTL, t: tr } = useI18n();
  const pending = useRef<(() => void) | null>(null);
  const runPending = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };
  const choose = (action: () => void) => {
    pending.current = action;
    onClose();
    setTimeout(runPending, Platform.OS === "ios" ? IOS_FALLBACK_MS : ANDROID_FADE_MS);
  };
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={Platform.OS === "ios" ? runPending : undefined}
    >
      {/* Tap areas, not accessibility elements: as one, the backdrop folded the
          whole sheet into a single element VoiceOver could not get inside. */}
      <Pressable testID="sheet-backdrop" accessible={false} onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
        <Pressable
          testID="sheet-panel"
          accessible={false}
          onPress={(e) => e.stopPropagation()}
          style={{
            backgroundColor: t.color.surface,
            borderTopLeftRadius: t.radius.lg,
            borderTopRightRadius: t.radius.lg,
            paddingHorizontal: t.screenPadding,
            paddingTop: t.spacing.md,
            // Clears the home indicator / Android gesture bar. Measured, not a
            // fixed guess — the guess was short on tall-navbar Android devices,
            // which put the last action partly under the bar.
            paddingBottom: t.spacing.md + insets.bottom,
            gap: t.spacing.xs,
          }}
        >
          {title ? (
            <Text
              raw
              style={{
                color: t.color.muted,
                fontSize: t.font.size.meta,
                lineHeight: t.font.line.meta,
                fontFamily: t.font.family.uiBold,
                paddingBottom: t.spacing.xs,
                textAlign: isRTL ? "right" : "left",
              }}
            >
              {tr(title)}
            </Text>
          ) : null}
          {actions.map((a) => (
            <Pressable
              key={a.label}
              accessibilityRole="button"
              onPress={() => choose(a.onPress)}
              style={({ pressed }) => ({
                flexDirection: isRTL ? "row-reverse" : "row",
                alignItems: "center",
                gap: t.spacing.ms,
                minHeight: 52,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              {a.icon ? <Icon name={a.icon} size={t.icon.md} color={a.destructive ? t.color.danger : t.color.primary} /> : null}
              <Text
                raw
                style={{
                  fontSize: t.font.size.body,
                  lineHeight: t.font.line.body,
                  color: a.destructive ? t.color.danger : t.color.ink,
                  fontFamily: t.font.family.ui,
                }}
              >
                {tr(a.label)}
              </Text>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
