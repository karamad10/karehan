import { Pressable, View } from "react-native";
import { Text } from "../ui/Text";
import { useTheme } from "../theme/useTheme";

// Seeded test accounts (supabase/seed.sql). Password is shared across all
// seeded auth users. Dev-only — never rendered in production builds.
const TEST_PASSWORD = "TestData!2026";
const ACCOUNTS: { label: string; email: string }[] = [
  { label: "Seeker", email: "test-seeker-001@talentsouq.test" },
  { label: "Employer", email: "test-employer-001@talentsouq.test" },
  { label: "Admin", email: "test-admin-01@talentsouq.test" },
];

/** Prefilled defaults for the login form in dev; empty in production. */
export const DEV_LOGIN_DEFAULTS = __DEV__
  ? { email: ACCOUNTS[0].email, password: TEST_PASSWORD }
  : { email: "", password: "" };

/**
 * Dev-only quick-login chips: one tap fills + signs in as a seeded test
 * account. Renders nothing in production (guarded by __DEV__).
 */
export function DevQuickLogin({ onPick }: { onPick: (email: string, password: string) => void }) {
  const t = useTheme();
  if (!__DEV__) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text raw style={{ fontSize: 11, letterSpacing: 1, color: t.color.muted }}>
        DEV · QUICK LOGIN
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {ACCOUNTS.map((a) => (
          <Pressable
            key={a.email}
            accessibilityRole="button"
            accessibilityLabel={`Quick login as ${a.label}`}
            onPress={() => onPick(a.email, TEST_PASSWORD)}
            style={{
              flex: 1,
              alignItems: "center",
              paddingVertical: 9,
              borderRadius: t.radius.chip,
              borderWidth: 1,
              borderColor: t.color.line,
              backgroundColor: t.color.surface2,
            }}
          >
            <Text raw style={{ fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
