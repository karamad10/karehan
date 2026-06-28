import { Pressable, View } from "react-native";
// expo-router bundles react-navigation bottom-tabs and re-exports its types
// through its build tree (there is no public top-level export for them).
import type { BottomTabBarProps } from "expo-router/build/react-navigation/bottom-tabs";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { tapSelection } from "../lib/haptics";

/**
 * Sage floating pill nav: a detached rounded-full bar with a soft shadow. The
 * active tab is a filled green lozenge (icon + label inline); inactive tabs are
 * icon-only. Hidden routes (expo-router `href: null`) carry
 * tabBarItemStyle.display === "none" and are skipped.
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
        paddingHorizontal: 14,
        paddingTop: 10,
        paddingBottom: Math.max(insets.bottom, 12),
        backgroundColor: t.color.paper,
      }}
    >
      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: t.color.surface,
          borderWidth: 1,
          borderColor: t.color.line,
          borderRadius: t.radius.pill,
          paddingVertical: 7,
          paddingHorizontal: 9,
          shadowColor: t.mode === "light" ? t.color.ink : "#000",
          shadowOpacity: t.mode === "light" ? 0.14 : 0.4,
          shadowRadius: 28,
          shadowOffset: { width: 0, height: 10 },
          elevation: 12,
        }}
      >
        {items.map(({ route, index }) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label =
            typeof options.title === "string" ? options.title : route.name;
          const fg = focused ? t.color.onPrimary : t.color.muted;
          const badge = options.tabBarBadge;

          const onPress = () => {
            tapSelection();
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              style={{
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                alignItems: "center",
                gap: focused ? 6 : 0,
                paddingVertical: 10,
                paddingHorizontal: focused ? 14 : 11,
                borderRadius: t.radius.pill,
                backgroundColor: focused ? t.color.primary : "transparent",
              }}
            >
              <View>
                {options.tabBarIcon?.({ focused, color: fg, size: 22 })}
                {badge != null && badge !== "" ? (
                  <View
                    style={{
                      position: "absolute",
                      top: -4,
                      right: -6,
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
              {focused ? (
                <Text raw style={{ color: fg, fontFamily: t.font.family.uiBold, fontSize: 13 }}>
                  {label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
