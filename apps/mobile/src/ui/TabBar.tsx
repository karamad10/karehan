import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
// expo-router bundles react-navigation bottom-tabs and re-exports its types
// through its build tree (there is no public top-level export for them).
import type { BottomTabBarProps } from "expo-router/build/react-navigation/bottom-tabs";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { tapSelection } from "../lib/haptics";
import { PRESS_SPRING } from "./Motion";

const ICON_SLOT = 28;
const TAB_SPRING = { mass: 0.5, damping: 15, stiffness: 220 } as const;

type TabButtonProps = {
  focused: boolean;
  label: string;
  color: string;
  badge?: string | number;
  renderIcon: (color: string) => React.ReactNode;
  onPress: () => void;
};

// One nav item with UI-thread motion: the active tab lifts + scales its icon and
// fades in a soft pill behind it; every tap gives a quick press dip.
function TabButton({ focused, label, color, badge, renderIcon, onPress }: TabButtonProps) {
  const t = useTheme();
  // Refresh is flat: the active tab is marked by its pill and filled icon, with
  // no lift or grow that reads as a shadow.
  const lift = t.design === "refresh" ? 0 : 1;
  const active = useSharedValue(focused ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    active.value = withSpring(focused ? 1 : 0, TAB_SPRING);
  }, [focused, active]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring((1 + active.value * 0.12 * lift) * (1 - pressed.value * 0.12), PRESS_SPRING) },
      { translateY: -active.value * 2 * lift },
    ],
  }));
  const pillStyle = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scale: 0.7 + active.value * 0.3 }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPressIn={() => (pressed.value = 1)}
      onPressOut={() => (pressed.value = 0)}
      onPress={onPress}
      style={{ flex: 1, flexBasis: 0, minWidth: 0, alignItems: "center", paddingVertical: 2 }}
    >
      <View style={{ width: "100%", alignItems: "center", justifyContent: "center", gap: 2 }}>
        <View style={{ width: ICON_SLOT + 20, height: ICON_SLOT, alignItems: "center", justifyContent: "center" }}>
          {/* The active pill is `surface2` on a `surface` bar. In the old light
              theme both were #FFFFFF, so this was invisible; surface2 is now a
              real tint and the two can never collide again (tokens.test.ts). */}
          <Animated.View
            style={[
              {
                position: "absolute",
                width: ICON_SLOT + 20,
                height: ICON_SLOT,
                // The unread dot below stays a circle; this one is a selection
                // ground behind an icon, so it follows the chips.
                borderRadius: t.radius.sm,
                backgroundColor: t.tabBar.pill,
              },
              pillStyle,
            ]}
          />
          <Animated.View
            style={[{ width: ICON_SLOT, height: ICON_SLOT, alignItems: "center", justifyContent: "center" }, iconStyle]}
          >
            {renderIcon(color)}
            {badge != null && badge !== "" ? (
              <View
                style={{
                  position: "absolute",
                  top: -5,
                  right: -8,
                  minWidth: 16,
                  height: 16,
                  paddingHorizontal: 4,
                  borderRadius: t.radius.pill,
                  backgroundColor: t.color.danger,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  raw
                  maxFontSizeMultiplier={1.2}
                  style={{ color: t.color.onDanger, fontSize: 10, fontFamily: t.font.family.uiBold }}
                >
                  {badge}
                </Text>
              </View>
            ) : null}
          </Animated.View>
        </View>
        <Text
          raw
          numberOfLines={1}
          // Without this a large-text user blows the label past its cell and it
          // clips mid-word. The icon still carries the meaning.
          maxFontSizeMultiplier={1.3}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={{
            alignSelf: "stretch",
            color,
            fontSize: t.font.size.micro,
            lineHeight: t.font.line.micro,
            includeFontPadding: false,
            textAlign: "center",
            fontFamily: focused ? t.font.family.uiBold : t.font.family.ui,
          }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/**
 * Bottom navigation: a flat bar (surface + hairline top border), icon and label
 * per tab, active tinted brand and inactive muted.
 *
 * Renamed from `SageTabBar` — "Sage" was a palette that died two rebrands before
 * this one, and the component's own doc comment still described a teal active
 * tint while the employer stack rendered it violet.
 *
 * Hidden routes (expo-router `href: null`) carry
 * tabBarItemStyle.display === "none" and are skipped.
 */
export function TabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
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
        backgroundColor: t.tabBar.bg,
        borderTopWidth: 1,
        borderTopColor: t.tabBar.line,
        paddingTop: t.spacing.sm,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 6,
      }}
    >
      {items.map(({ route, index }) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const label = typeof options.title === "string" ? options.title : route.name;

        return (
          <TabButton
            key={route.key}
            focused={focused}
            label={label}
            color={focused ? t.color.primary : t.color.muted}
            badge={options.tabBarBadge as string | number | undefined}
            renderIcon={(c) => options.tabBarIcon?.({ focused, color: c, size: 24 })}
            onPress={() => {
              tapSelection();
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
            }}
          />
        );
      })}
    </View>
  );
}
