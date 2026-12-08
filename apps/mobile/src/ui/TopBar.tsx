import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { HEADER_STRIP, pushedHeaderRightFor } from "./PageTitle";

/**
 * The header for a pushed screen that has no page title of its own (a
 * profile, a job, a conversation): "Back" and the same header icons, on the
 * page colour, at the height the tabs use. Replaces the native navigation bar,
 * whose extra height pushed every such screen's content down.
 */
export function TopBar({ base }: { base: string }) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        // Same strip as PageTitle: same top offset (the screen padding under the
        // safe area) and height, so Back and the icons sit where they sit on
        // the tabs.
        paddingTop: insets.top + t.screenPadding,
        paddingHorizontal: t.screenPadding,
        minHeight: insets.top + t.screenPadding + HEADER_STRIP,
        backgroundColor: t.color.paper,
        flexDirection: isRTL ? "row-reverse" : "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("Back")}
        onPress={() => (router.canGoBack() ? router.back() : undefined)}
        hitSlop={12}
        style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 2, minHeight: 44 }}
      >
        <Icon name={isRTL ? "chevronRight" : "chevronLeft"} size={t.icon.xs} color={t.color.primary} />
        <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>Back</Text>
      </Pressable>
      {pushedHeaderRightFor(base)}
    </View>
  );
}
