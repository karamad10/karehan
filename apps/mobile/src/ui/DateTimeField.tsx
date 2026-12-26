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
// The sheet's tap areas (backdrop closes, panel swallows taps) must not be
// accessibility elements: a Pressable is one by default, and it folded the
// title, the picker and Done into a single unreachable VoiceOver element.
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
  // Android has no combined date-and-time dialog (the library quietly shows
  // the date only), so it runs two dialogs in a row: date, then time.
  const [androidStep, setAndroidStep] = useState<"date" | "time" | null>(null);
  const [draft, setDraft] = useState(() => value ?? new Date(Date.now() + 60 * 60 * 1000));

  const openPicker = () => {
    setDraft(value ?? new Date(Date.now() + 60 * 60 * 1000));
    if (Platform.OS === "android") setAndroidStep("date");
    else setOpen(true);
  };
  const display = value
    ? `${formatDate(value, language, { weekday: "short", month: "short", day: "numeric" })} · ${formatDate(value, language, TIME_ONLY)}`
    : tr("Select date & time");

  /** `base` with the calendar day of `day`. */
  const withDay = (base: Date, day: Date) => {
    const d = new Date(base);
    d.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
    return d;
  };
  /** `base` with the hour and minute of `time`. */
  const withTime = (base: Date, time: Date) => {
    const d = new Date(base);
    d.setHours(time.getHours(), time.getMinutes(), 0, 0);
    return d;
  };

  const androidPicker =
    androidStep === "date" ? (
      <NativeDateTimePicker
        key="date"
        value={draft}
        mode="date"
        minimumDate={minDate ?? new Date()}
        presentation="dialog"
        accentColor={t.color.primary}
        onValueChange={(_event, selected) => {
          setDraft((d) => withDay(d, selected));
          setAndroidStep("time");
        }}
        onDismiss={() => setAndroidStep(null)}
      />
    ) : androidStep === "time" ? (
      <NativeDateTimePicker
        key="time"
        value={draft}
        mode="time"
        presentation="dialog"
        accentColor={t.color.primary}
        onValueChange={(_event, selected) => {
          const next = withTime(draft, selected);
          setDraft(next);
          onChange(next);
          setAndroidStep(null);
        }}
        onDismiss={() => setAndroidStep(null)}
      />
    ) : null;

  // iOS: the calendar, then its own time row, so the time is never hidden
  // behind a compact chip.
  const iosPicker = (
    <View style={{ gap: t.spacing.sm }}>
      <NativeDateTimePicker
        value={draft}
        mode="date"
        display="inline"
        minimumDate={minDate ?? new Date()}
        accentColor={t.color.primary}
        onValueChange={(_event, selected) => setDraft((d) => withDay(d, selected))}
      />
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, fontFamily: t.font.family.uiBold }}>
          {tr("Time")}
        </Text>
        <NativeDateTimePicker
          value={draft}
          mode="time"
          display="compact"
          accentColor={t.color.primary}
          onValueChange={(_event, selected) => setDraft((d) => withTime(d, selected))}
        />
      </View>
    </View>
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
          borderWidth: t.field.width,
          borderColor: t.field.border,
          borderRadius: t.radius.md,
          backgroundColor: t.field.bg,
          paddingHorizontal: t.spacing.md,
          minHeight: 48,
        }}
      >
        <Text raw style={{ color: value ? t.color.ink : t.color.subtle, fontSize: t.font.size.body, textAlign: isRTL ? "right" : "left" }}>
          {display}
        </Text>
      </Pressable>

      {Platform.OS === "android" ? androidPicker : null}
      {Platform.OS === "ios" ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable testID="date-sheet-backdrop" accessible={false} onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
            <Pressable testID="date-sheet" accessible={false} onPress={(event) => event.stopPropagation()} style={{ backgroundColor: t.color.paper, borderTopLeftRadius: t.radius.lg, borderTopRightRadius: t.radius.lg, padding: t.spacing.md, paddingBottom: t.spacing.md + insets.bottom, gap: t.spacing.md }}>
              <Text raw style={{ color: t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>{tr(label)}</Text>
              {iosPicker}
              <Button label="Done" onPress={() => { onChange(draft); setOpen(false); }} />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}
