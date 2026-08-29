import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { Button, Input, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { addDays, startOfDay, useInterviews, type InterviewMode } from "./useInterviews";

const MODES: { value: InterviewMode; label: string }[] = [
  { value: "video", label: "Video" },
  { value: "phone", label: "Phone" },
  { value: "on_site", label: "On site" },
];

/** 09:00 → 17:30 in 30-minute steps. */
const SLOTS = Array.from({ length: 18 }, (_, i) => {
  const minutes = 9 * 60 + i * 30;
  return { h: Math.floor(minutes / 60), m: minutes % 60 };
});

function Pill({
  label, selected, onPress,
}: { label: string; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        paddingVertical: 6, paddingHorizontal: 12,
        borderRadius: t.radius.pill,
        borderWidth: 1,
        borderColor: selected ? t.color.primary : t.color.line,
        backgroundColor: selected ? t.color.primaryTint : "transparent",
      }}
    >
      <Text
        raw
        style={{
          fontSize: t.font.size.meta,
          color: selected ? t.color.primaryDeep : t.color.muted,
          fontFamily: selected ? t.font.family.uiBold : t.font.family.ui,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Schedule an interview against one application (spec Section 5).
 *
 * Day + slot chips instead of a native date picker: the app has no date-picker
 * dependency, interviews are almost always booked inside the next fortnight,
 * and chips keep the whole flow on one screen. Times are built in the device's
 * local zone and sent as an absolute instant, so the stored value is unambiguous.
 */
export function InterviewScheduler({ applicationId }: { applicationId: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const { schedule } = useInterviews();

  const [dayOffset, setDayOffset] = useState(0);
  const [slot, setSlot] = useState<{ h: number; m: number } | null>(null);
  const [mode, setMode] = useState<InterviewMode>("video");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);

  const days = useMemo(
    () => Array.from({ length: 14 }, (_, i) => ({ offset: i, date: addDays(startOfDay(), i) })),
    [],
  );

  const dayLabel = (offset: number, date: Date) => {
    if (offset === 0) return i18n.t("Today");
    if (offset === 1) return i18n.t("Tomorrow");
    return date.toLocaleDateString([], { weekday: "short", day: "numeric" });
  };

  const slotLabel = (s: { h: number; m: number }) => {
    const d = new Date(); d.setHours(s.h, s.m, 0, 0);
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  };

  const onSchedule = async () => {
    if (!slot) return;
    const when = addDays(startOfDay(), dayOffset);
    when.setHours(slot.h, slot.m, 0, 0);
    if (when.getTime() <= Date.now()) {
      Alert.alert(i18n.t("Pick a future time"), i18n.t("That slot has already passed."));
      return;
    }
    setSaving(true);
    try {
      await schedule({
        application_id: applicationId,
        scheduled_at: when.toISOString(),
        mode,
        meeting_url: mode === "on_site" ? null : meetingUrl.trim() || null,
        location: mode === "on_site" ? location.trim() || null : null,
      });
      setSlot(null); setMeetingUrl(""); setLocation("");
      Alert.alert(i18n.t("Interview scheduled"), i18n.t("The candidate has been notified."));
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't schedule the interview"), e?.message ?? i18n.t("Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard label="Schedule interview" icon="calendar">
      <View style={{ gap: t.spacing.sm }}>
        <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{i18n.t("Day")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
          {days.map((d) => (
            <Pill
              key={d.offset}
              label={dayLabel(d.offset, d.date)}
              selected={dayOffset === d.offset}
              onPress={() => setDayOffset(d.offset)}
            />
          ))}
        </ScrollView>

        <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{i18n.t("Time")}</Text>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
          {SLOTS.map((s) => (
            <Pill
              key={`${s.h}:${s.m}`}
              label={slotLabel(s)}
              selected={slot?.h === s.h && slot?.m === s.m}
              onPress={() => setSlot(s)}
            />
          ))}
        </View>

        <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{i18n.t("Mode")}</Text>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
          {MODES.map((m) => (
            <Pill key={m.value} label={i18n.t(m.label)} selected={mode === m.value} onPress={() => setMode(m.value)} />
          ))}
        </View>

        {mode === "on_site" ? (
          <Input label="Location" value={location} onChangeText={setLocation} placeholder="Office address" />
        ) : (
          <Input
            label="Meeting link"
            value={meetingUrl}
            onChangeText={setMeetingUrl}
            placeholder="https://…"
            autoCapitalize="none"
            keyboardType="url"
          />
        )}

        <Button label="Schedule" icon="calendar" loading={saving} disabled={!slot} onPress={onSchedule} />
      </View>
    </SectionCard>
  );
}
