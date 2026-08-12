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

const ICON_SLOT_SIZE = 28;
const LABEL_LINE_HEIGHT = 14;
const TAB_SPRING = { mass: 0.5, damping: 15, stiffness: 220 } as const;

type TabButtonProps = {
  focused: boolean;
  label: string;
  color: string;
  badge?: string | number;
  isRTL: boolean;
  renderIcon: (color: string) => React.ReactNode;
  onPress: () => void;
};

// One nav item with UI-thread motion: the active tab lifts + scales its icon and
// fades in a soft pill behind it; every tap gives a quick press dip.
function TabButton({ focused, label, color, badge, isRTL, renderIcon, onPress }: TabButtonProps) {
  const t = useTheme();
  const active = useSharedValue(focused ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    active.value = withSpring(focused ? 1 : 0, TAB_SPRING);
  }, [focused, active]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring((1 + active.value * 0.12) * (1 - pressed.value * 0.12), PRESS_SPRING) },
      { translateY: -active.value * 2 },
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
      style={{ flex: 1, flexBasis: 0, minWidth: 0, alignItems: "center", justifyContent: "flex-start", paddingVertical: 2 }}
    >
      <View style={{ width: "100%", alignItems: "center", justifyContent: "center", gap: 2 }}>
        <View style={{ width: ICON_SLOT_SIZE + 20, height: ICON_SLOT_SIZE, alignItems: "center", justifyContent: "center" }}>
          <Animated.View
            style={[
              { position: "absolute", width: ICON_SLOT_SIZE + 20, height: ICON_SLOT_SIZE, borderRadius: ICON_SLOT_SIZE, backgroundColor: t.color.surface2 },
              pillStyle,
            ]}
          />
          <Animated.View style={[{ width: ICON_SLOT_SIZE, height: ICON_SLOT_SIZE, alignItems: "center", justifyContent: "center" }, iconStyle]}>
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
          </Animated.View>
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
}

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

        const onPress = () => {
          tapSelection();
          const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        };

        return (
          <TabButton
            key={route.key}
            focused={focused}
            label={label}
            color={color}
            badge={options.tabBarBadge as string | number | undefined}
            isRTL={i18n.isRTL}
            renderIcon={(c) => options.tabBarIcon?.({ focused, color: c, size: 24 })}
            onPress={onPress}
          />
        );
      })}
    </View>
  );
}
