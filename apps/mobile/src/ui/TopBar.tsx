import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { HEADER_STRIP, STRIP_BOTTOM, STRIP_TOP, pushedHeaderRightFor } from "./PageTitle";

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
        // Same strip as PageTitle: same offset under the safe area, height and
        // rule, so Back and the icons sit where they sit on the tabs.
        paddingTop: insets.top + STRIP_TOP,
        paddingHorizontal: t.screenPadding,
        paddingBottom: STRIP_BOTTOM,
        minHeight: insets.top + STRIP_TOP + HEADER_STRIP + STRIP_BOTTOM,
        borderBottomWidth: 1,
        borderBottomColor: t.color.line,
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
        // On the caption line, like the eyebrow in PageTitle.
        style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 2, alignSelf: "flex-end", paddingBottom: 2 }}
      >
        <Icon name={isRTL ? "chevronRight" : "chevronLeft"} size={t.icon.xs} color={t.color.primary} />
        <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>Back</Text>
      </Pressable>
      {pushedHeaderRightFor(base)}
    </View>
  );
}
