import { Platform } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { useTheme } from "../theme/useTheme";
import { themes, themesArabic } from "../theme/tokens";

/**
 * Sign in with Apple, iOS only. Apple allows only black, white or
 * white-with-outline: white-outline in light mode (a pair with the Google
 * button, leaving the brand green the one filled button), solid white in dark
 * (Google's button turns white there too).
 * App Store Guideline 4.8 requires it wherever
 * Google sign-in is offered, and Apple's own button is used so the label, logo
 * and localisation follow the HIG without review risk.
 *
 * The native flow in AuthProvider needs the Supabase Apple provider enabled
 * with the bundle id (com.karehan.app) as its Client ID — nothing else.
 */
export function AppleSignInButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const t = useTheme();
  if (Platform.OS !== "ios") return null;
  const dark = t === themes.dark || t === themesArabic.dark;
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        dark
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE
      }
      cornerRadius={t.radius.md}
      style={{ height: 48, width: "100%", opacity: disabled ? 0.5 : 1 }}
      onPress={disabled ? () => {} : onPress}
    />
  );
}
