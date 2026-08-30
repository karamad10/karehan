import { useRouter } from "expo-router";
import { HeaderIconButton } from "./HeaderIconButton";
import { useI18n } from "../i18n/useI18n";

/**
 * The default back action for every pushed screen in a Tabs group.
 *
 * Tab screens reached via `router.push` (everything registered `href: null`
 * in the layout — ATS, Interviews, Branding, Credits, etc.) sit inside a
 * bottom-tab navigator, not a stack, so React Navigation doesn't draw a back
 * chevron for them the way it would in a real stack. The only way back was
 * the iOS edge-swipe gesture, which is invisible if you don't already know
 * it's there. This makes the way back visible everywhere those screens are.
 */
export function BackButton() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  return (
    <HeaderIconButton
      symbol={{
        ios: isRTL ? "chevron.right" : "chevron.left",
        android: isRTL ? "arrow_forward" : "arrow_back",
        web: isRTL ? "arrow_forward" : "arrow_back",
      }}
      label={t("Back")}
      onPress={() => router.back()}
    />
  );
}
