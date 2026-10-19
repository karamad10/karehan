import { Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Text } from "../ui/Text";

/**
 * Says what push is for before the system asks (report RPT-2026-014 §7: the
 * permission dialog appeared on first launch with no reason given). Shown once,
 * after onboarding. "Turn on" triggers the one system prompt; "Not now" is
 * remembered and the app never asks by itself again.
 */
export function PushPrompt({
  visible,
  onAccept,
  onDismiss,
}: {
  visible: boolean;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
        <View
          style={{
            backgroundColor: t.color.surface,
            borderTopLeftRadius: t.radius.lg,
            borderTopRightRadius: t.radius.lg,
            paddingHorizontal: t.screenPadding,
            paddingTop: t.spacing.lg,
            paddingBottom: t.spacing.md + insets.bottom,
            gap: t.spacing.ms,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: t.radius.md,
              backgroundColor: t.color.primaryTint,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="bell" size={t.icon.md} color={t.color.onPrimaryTint} />
          </View>
          <Text style={{ fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiBold }}>
            Stay on top of your applications
          </Text>
          <Text style={{ color: t.color.muted }}>
            We&apos;ll notify you when an employer replies or schedules an interview. You can change this any time in Settings.
          </Text>
          <Button label="Turn on notifications" icon="bell" onPress={onAccept} />
          <Button label="Not now" variant="ghost" onPress={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}
