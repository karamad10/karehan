import { ScrollView, View, Switch } from "react-native";
import { SkeletonList, Text, SectionCard, SegmentedControl } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useNotificationPreferences } from "./useNotificationPreferences";
import { useI18n } from "../i18n/useI18n";
import { useAuth } from "../auth/useAuth";
import { enablePushNotifications } from "./usePushRegistration";
import { useEmailPreferences, type JobMatchFrequency } from "./useEmailPreferences";

const FREQUENCIES = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
] as const;

function Row({
  label,
  sub,
  value,
  onChange,
  disabled,
}: {
  label: string;
  sub?: string;
  value: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12 }}>
      <View style={{ flex: 1, paddingRight: i18n.isRTL ? 0 : 12, paddingLeft: i18n.isRTL ? 12 : 0 }}>
        <Text style={{ fontSize: t.font.size.body, color: disabled ? t.color.muted : t.color.ink }}>{label}</Text>
        {sub ? <Text style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{sub}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: t.color.primary }} />
    </View>
  );
}

export function NotificationSettings() {
  const t = useTheme();
  const { data, set, isLoading } = useNotificationPreferences();
  const { userId, role } = useAuth();
  const email = useEmailPreferences();
  const isSeeker = role === "job_seeker";

  if (isLoading || !data) {
    return (
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding }}
      >
        <SkeletonList count={2} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md }}
    >
      <SectionCard label="General" icon="settings">
        <Row
          label="Push notifications"
          sub="Master switch for this device"
          value={data.push_enabled}
          onChange={(v) => {
            set({ push_enabled: v });
            // Turning push on here is the user asking for it, so this is the one
            // place that may show the system prompt after "Not now".
            if (v && userId) void enablePushNotifications(userId);
          }}
        />
      </SectionCard>
      <SectionCard label="What to notify me about" icon="bell">
        {/* Each side sees only what can happen to it: seekers apply and get
            job alerts; employers get applicants and billing. */}
        {isSeeker ? (
          <Row
            label="Application updates"
            sub="Status changes on your applications"
            value={data.app_status_updates}
            onChange={(v) => set({ app_status_updates: v })}
          />
        ) : (
          <Row
            label="New applicants"
            sub="When someone applies to your job"
            value={data.new_applicants}
            onChange={(v) => set({ new_applicants: v })}
          />
        )}
        {isSeeker ? (
          <Row
            label="Job match alerts"
            sub="When a new job matches one of your saved searches"
            value={(data as any).job_alerts ?? true}
            onChange={(v) => set({ job_alerts: v })}
          />
        ) : (
          <Row
            label="Billing & payments"
            sub="Trial, renewal, and payment alerts"
            value={data.billing_alerts ?? true}
            onChange={(v) => set({ billing_alerts: v })}
          />
        )}
        <Row label="Expiry reminders · soon" value={false} disabled />
      </SectionCard>
      {role === "job_seeker" && email.data ? (
        <SectionCard label="Email" icon="mail">
          <Row
            label="Job match emails"
            sub="New jobs that fit your profile, sent to your inbox"
            value={email.data.on}
            onChange={(v) => void email.set({ on: v })}
          />
          {email.data.on ? (
            <View style={{ paddingTop: 4, paddingBottom: 8 }}>
              <SegmentedControl<JobMatchFrequency>
                options={FREQUENCIES}
                value={email.data.frequency}
                onChange={(f) => void email.set({ frequency: f })}
              />
            </View>
          ) : null}
        </SectionCard>
      ) : null}
    </ScrollView>
  );
}
