import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Button, DateTimeField, Input, SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useInterviews, type InterviewMode } from "./useInterviews";
import { errorText } from "../lib/userError";

const MODES: { value: InterviewMode; label: string }[] = [
  { value: "video", label: "Video" },
  { value: "phone", label: "Phone" },
  { value: "on_site", label: "On site" },
];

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
        minHeight: 40, justifyContent: "center",
        paddingHorizontal: t.spacing.ms,
        borderRadius: t.radius.chip,
        borderWidth: 1,
        borderColor: selected ? t.color.primary : t.color.line,
        backgroundColor: selected ? t.color.primaryTint : "transparent",
      }}
    >
      <Text
        raw
        style={{
          fontSize: t.font.size.meta,
          color: selected ? t.color.onPrimaryTint : t.color.muted,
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
 * A real calendar + time-of-day picker (DateTimeField), not day/slot chips —
 * those topped out at a fortnight and made picking a time a horizontal-scroll
 * hunt. Times are built in the device's local zone and sent as an absolute
 * instant, so the stored value is unambiguous.
 */
export function InterviewScheduler({ applicationId }: { applicationId: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const { schedule } = useInterviews();

  const [when, setWhen] = useState<Date | null>(null);
  const [mode, setMode] = useState<InterviewMode>("video");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);

  const onSchedule = async () => {
    if (!when) return;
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
      setWhen(null); setMeetingUrl(""); setLocation("");
      Alert.alert(i18n.t("Interview scheduled"), i18n.t("The candidate has been notified."));
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't schedule the interview"), errorText(e, i18n.t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard label="Schedule interview" icon="calendar">
      <View style={{ gap: t.spacing.sm }}>
        <DateTimeField label="Date & time" value={when} onChange={setWhen} />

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

        <Button label="Schedule" icon="calendar" loading={saving} disabled={!when} onPress={onSchedule} />
      </View>
    </SectionCard>
  );
}
