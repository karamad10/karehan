import { ActivityIndicator, Image, StyleSheet, useColorScheme, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { themes } from "../theme/tokens";

// Boot/loading screen — shown while fonts load and auth resolves. Deliberately
// provider-independent (no theme / i18n context) so it can render before the
// providers mount in RootLayout; it reads the palette objects directly instead.
//
// Previously this decoded a 1.2 MB skyline photograph before the app had even
// started, and painted the spinner in #10B981 — the pre-rebrand accent,
// hardcoded and left behind.
const MARK_LIGHT = require("../../assets/images/ts-mark.png");
// Design experiment branch: development builds open in Refresh, so the splash
// mark matches it. Release builds keep the original.
const MARK_FOREST = require("../../assets/images/ts-mark-forest.png");
const MARK_DARK = require("../../assets/images/ts-mark-ondark.png");

export function AppLoadingScreen() {
  const isDark = useColorScheme() === "dark";
  const c = (isDark ? themes.dark : themes.light).color;
  return (
    <View style={[styles.root, { backgroundColor: c.paper }]}>
      <Animated.View entering={FadeIn.duration(400)} style={styles.center}>
        <Image source={isDark ? MARK_DARK : __DEV__ ? MARK_FOREST : MARK_LIGHT} style={styles.logo} resizeMode="contain" />
        <View style={styles.spinner}>
          <ActivityIndicator color={c.primary} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  logo: { width: 96, height: 96 },
  spinner: { position: "absolute", bottom: 96 },
});
