import { useState } from "react";
import { Modal, Platform, Pressable, View } from "react-native";
import NativeDateTimePicker from "@expo/ui/community/datetime-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { TIME_ONLY, formatDate } from "../lib/formatDate";
import { Text } from "./Text";
import { Button } from "./Button";

/** Native calendar and time-of-day control backed by Expo UI. */
export function DateTimeField({
  label = "Date & time",
  value,
  onChange,
  minDate,
}: {
  label?: string;
  value: Date | null;
  onChange: (value: Date) => void;
  minDate?: Date;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { isRTL, language, t: tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => value ?? new Date(Date.now() + 60 * 60 * 1000));

  const openPicker = () => {
    setDraft(value ?? new Date(Date.now() + 60 * 60 * 1000));
    setOpen(true);
  };
  const display = value
    ? `${formatDate(value, language, { weekday: "short", month: "short", day: "numeric" })} · ${formatDate(value, language, TIME_ONLY)}`
    : tr("Select date & time");

  const picker = (
    <NativeDateTimePicker
      value={draft}
      mode="datetime"
      minimumDate={minDate ?? new Date()}
      presentation={Platform.OS === "android" ? "dialog" : "inline"}
      accentColor={t.color.primary}
      onValueChange={(_event, selected) => {
        setDraft(selected);
        if (Platform.OS === "android") {
          onChange(selected);
          setOpen(false);
        }
      }}
      onDismiss={() => setOpen(false)}
    />
  );

  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
        {tr(label)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr(label)}
        onPress={openPicker}
        style={{
          flexDirection: isRTL ? "row-reverse" : "row",
          alignItems: "center",
          borderWidth: 1.5,
          borderColor: t.color.fieldBorder,
          borderRadius: t.radius.md,
          backgroundColor: t.color.surface2,
          paddingHorizontal: t.spacing.md,
          minHeight: 48,
        }}
      >
        <Text raw style={{ color: value ? t.color.ink : t.color.subtle, fontSize: t.font.size.body, textAlign: isRTL ? "right" : "left" }}>
          {display}
        </Text>
      </Pressable>

      {open && Platform.OS === "android" ? picker : null}
      {Platform.OS === "ios" ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
            <Pressable onPress={(event) => event.stopPropagation()} style={{ backgroundColor: t.color.paper, borderTopLeftRadius: t.radius.lg, borderTopRightRadius: t.radius.lg, padding: t.spacing.md, paddingBottom: t.spacing.md + insets.bottom, gap: t.spacing.md }}>
              <Text raw style={{ color: t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>{tr(label)}</Text>
              {picker}
              <Button label="Done" onPress={() => { onChange(draft); setOpen(false); }} />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}
