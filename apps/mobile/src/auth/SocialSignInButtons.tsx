import { Platform, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { AppleSignInButton } from "./AppleSignInButton";
import { GoogleSignInButton } from "./GoogleSignInButton";

/**
 * The two sign-in buttons as a matched pair: same height, radius and spacing.
 * On iPhone, Apple's comes first (it is the one most people there use).
 */
export function SocialSignInButtons({
  busy,
  onPress,
}: {
  busy?: "google" | "apple";
  onPress: (provider: "google" | "apple") => void;
}) {
  const t = useTheme();
  const apple = <AppleSignInButton key="apple" disabled={!!busy} onPress={() => onPress("apple")} />;
  const google = (
    <GoogleSignInButton key="google" loading={busy === "google"} disabled={!!busy} onPress={() => onPress("google")} />
  );
  return <View style={{ gap: t.spacing.ms }}>{Platform.OS === "ios" ? [apple, google] : [google]}</View>;
}
