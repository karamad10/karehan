import { ActivityIndicator, Image, ImageBackground, StyleSheet, useColorScheme, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

// Full-bleed boot/loading screen using the app's skyline artwork — shown while
// fonts load and auth resolves. Deliberately provider-independent (no theme /
// i18n context) so it can render before the providers mount in RootLayout.
const BG_DARK = require("../../assets/images/bg-skyline-dark.png");
const BG_LIGHT = require("../../assets/images/bg-skyline-light.png");
const LOGO = require("../../assets/images/splash-icon.png");

const DARK_SKY = "#071A2E";
const LIGHT_SKY = "#D5DCEC";
const BRAND = "#10B981";

export function AppLoadingScreen() {
  const isDark = useColorScheme() !== "light";
  return (
    <ImageBackground
      source={isDark ? BG_DARK : BG_LIGHT}
      resizeMode="cover"
      style={[styles.root, { backgroundColor: isDark ? DARK_SKY : LIGHT_SKY }]}
    >
      <Animated.View entering={FadeIn.duration(400)} style={styles.center}>
        <Image source={LOGO} style={styles.logo} resizeMode="contain" />
        <View style={styles.spinner}>
          <ActivityIndicator color={BRAND} />
        </View>
      </Animated.View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 28 },
  logo: { width: 120, height: 120 },
  spinner: { position: "absolute", bottom: 96 },
});
