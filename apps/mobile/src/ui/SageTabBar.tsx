import { Pressable, View } from "react-native";
// expo-router bundles react-navigation bottom-tabs and re-exports its types
// through its build tree (there is no public top-level export for them).
import type { BottomTabBarProps } from "expo-router/build/react-navigation/bottom-tabs";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { tapSelection } from "../lib/haptics";

const ICON_SLOT_SIZE = 28;
const LABEL_LINE_HEIGHT = 14;

/**
 * TalentSouq bottom nav: a flat bar (surface, hairline top border) with an
 * icon + label per tab; the active tab is tinted teal, inactive is muted —
 * matching the brand style guide. Hidden routes (expo-router `href: null`)
 * carry tabBarItemStyle.display === "none" and are skipped.
 */
export function SageTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const t = useTheme();
  const i18n = useI18n();

  const items = state.routes
    .map((route, index) => ({ route, index }))
    .filter(({ route }) => {
      const o = descriptors[route.key].options;
      return (o.tabBarItemStyle as { display?: string } | undefined)?.display !== "none";
    });

  return (
    <View
      style={{
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "stretch",
        backgroundColor: t.color.surface,
        borderTopWidth: 1,
        borderTopColor: t.color.line,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 6,
      }}
    >
      {items.map(({ route, index }) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const label = typeof options.title === "string" ? options.title : route.name;
        const color = focused ? t.color.primary : t.color.muted;
        const badge = options.tabBarBadge;

        const onPress = () => {
          tapSelection();
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={onPress}
            style={{
              flex: 1,
              flexBasis: 0,
              minWidth: 0,
              alignItems: "center",
              justifyContent: "flex-start",
              paddingVertical: 2,
            }}
          >
            <View style={{ width: "100%", alignItems: "center", justifyContent: "center", gap: 2 }}>
              <View
                style={{
                  width: ICON_SLOT_SIZE,
                  height: ICON_SLOT_SIZE,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {options.tabBarIcon?.({ focused, color, size: 24 })}
                {badge != null && badge !== "" ? (
                  <View
                    style={{
                      position: "absolute",
                      top: -5,
                      right: -8,
                      minWidth: 16,
                      height: 16,
                      paddingHorizontal: 4,
                      borderRadius: 8,
                      backgroundColor: t.color.danger,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text raw style={{ color: t.color.onDanger, fontSize: 10, fontFamily: t.font.family.uiBold }}>
                      {badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                raw
                numberOfLines={1}
                style={{
                  alignSelf: "stretch",
                  height: LABEL_LINE_HEIGHT,
                  color,
                  fontSize: 11,
                  lineHeight: LABEL_LINE_HEIGHT,
                  includeFontPadding: false,
                  textAlign: "center",
                  textAlignVertical: "center",
                  fontFamily: focused ? t.font.family.uiBold : t.font.family.ui,
                }}
              >
                {label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
