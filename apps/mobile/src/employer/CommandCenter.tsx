import { View, type StyleProp, type ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { SectionCard, Icon, Text, type IconName } from "../ui";
import { AnimatedPressable, usePressScale } from "../ui/Motion";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useOrganization } from "./useOrganization";
import { useSubscription } from "../billing/useSubscription";

type Action = {
  label: string;
  icon: IconName;
  to: string;
  /** Params for routes that need them. */
  params?: Record<string, string>;
};

function Tile({ action, style }: { action: Action; style?: object }) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const press = usePressScale();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={i18n.t(action.label)}
      onPress={() => router.push({ pathname: action.to, params: action.params } as never)}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        {
          // Three per row: a third of the width, less the two gaps between them.
          flexBasis: "31%",
          flexGrow: 1,
          alignItems: "center",
          gap: 6,
          paddingVertical: t.spacing.sm,
          paddingHorizontal: 4,
          borderRadius: t.radius.md,
          backgroundColor: t.color.surface2,
        },
        style,
        press.style,
      ]}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: t.radius.sm,
          backgroundColor: t.color.primaryTint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={action.icon} size={18} color={t.color.primaryDeep} />
      </View>
      <Text
        numberOfLines={2}
        style={{
          fontSize: t.font.size.micro,
          lineHeight: t.font.line.micro,
          color: t.color.ink,
          textAlign: "center",
        }}
      >
        {action.label}
      </Text>
    </AnimatedPressable>
  );
}

/**
 * Every employer action in one grid.
 *
 * The dashboard tells you the state of your hiring; this is how you act on it
 * without hunting through five section cards and a profile screen for the
 * screen you already know the name of. Deliberately excludes anything that is
 * *about the account holder* — company details, personal profile, sign-out —
 * which stay on the profile screen: this is a control surface, not a settings
 * page.
 *
 * Entries are hidden, not disabled, when the plan or the org role rules them
 * out. A tile that only leads to a refusal is worse than no tile.
 */
export function CommandCenter({ style }: { style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const i18n = useI18n();
  const { allows } = useOrganization();
  const { canPostJobs, plan } = useSubscription();
  const premium = plan === "premium";

  const actions: Action[] = [
    ...(canPostJobs
      ? ([
          { label: "Post a job", icon: "add", to: "/(employer)/post-job" },
          { label: "My jobs", icon: "briefcase", to: "/(employer)/jobs" },
        ] as Action[])
      : []),
    { label: "Applicants", icon: "people", to: "/(employer)/ats" },
    { label: "Find candidates", icon: "search", to: "/(employer)/find-candidates" },
    { label: "CV folders", icon: "folder", to: "/(employer)/folders" },
    { label: "Interviews", icon: "calendar", to: "/(employer)/interviews" },
    { label: "Assessments", icon: "clipboard", to: "/(employer)/assessments" },
    { label: "TalentSouq AI", icon: "ai", to: "/(employer)/matches" },
    // Premium-only in the database and re-checked in the edge function; the
    // screen itself explains the gate, so it is worth advertising on Premium
    // and worth hiding elsewhere.
    ...(premium
      ? ([{ label: "Response manager", icon: "send", to: "/(employer)/response-manager" }] as Action[])
      : []),
    { label: "Messages", icon: "message", to: "/(employer)/messages" },
    { label: "Community", icon: "news", to: "/(employer)/feed" },
    { label: "Subscription", icon: "billing", to: "/(employer)/billing" },
    { label: "Credits", icon: "premium", to: "/(employer)/credits" },
    { label: "Branding", icon: "company", to: "/(employer)/branding" },
    ...(allows("org.manage_members")
      ? ([{ label: "Team & seats", icon: "person", to: "/(employer)/members" }] as Action[])
      : []),
    { label: "Notifications", icon: "bell", to: "/(employer)/notification-settings" },
  ];

  return (
    <SectionCard label="Start here — Command center" icon="settings" style={style}>
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
        Every tool in one place.
      </Text>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
        {actions.map((action) => (
          <Tile key={action.to} action={action} />
        ))}
        {/* Keeps a trailing row of one or two tiles the same width as a full
            row instead of stretching them across it. */}
        {actions.length % 3 === 1 ? <View style={{ flexBasis: "31%", flexGrow: 1 }} /> : null}
        {actions.length % 3 !== 0 ? <View style={{ flexBasis: "31%", flexGrow: 1 }} /> : null}
      </View>
    </SectionCard>
  );
}
