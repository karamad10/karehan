import { useEffect, useState, type ReactNode } from "react";
import { AppState, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { decideAppGate, parseAppStatus, STORE_URLS, type AppGate, type AppPlatform } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "../ui/Text";
import { Button } from "../ui/Button";
import { Icon, type IconName } from "../ui/Icon";

/**
 * Maintenance mode and forced update, switched from the admin site's Health
 * page (app_settings "maintenance" and "app_versions").
 *
 * Checked on launch, whenever the app comes back to the foreground, and every
 * five minutes while open. Fails OPEN: if the status can't be loaded, nothing
 * is blocked and the app behaves exactly as before.
 *
 * The installed version is the native app version. runtimeVersion uses the
 * appVersion policy, so Updates.runtimeVersion is that version on store builds
 * and null in development, where the gate never blocks. Release builds without
 * updates fall back to app.json's version.
 */

export const APP_STATUS_QUERY_KEY = ["app-status"] as const;
const DISMISSED_KEY = "app-status:dismissed-update";
const platform: AppPlatform = Platform.OS === "ios" ? "ios" : "android";

export function installedAppVersion(): string | null {
  // Builds with updates switched off (local end-to-end test builds) have no
  // runtimeVersion; the version from app.json is the same number there.
  return Updates.runtimeVersion || (__DEV__ ? null : Constants.expoConfig?.version || null);
}

function useAppStatus() {
  const query = useQuery({
    queryKey: APP_STATUS_QUERY_KEY,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_app_status");
      if (error) throw error;
      return parseAppStatus(data);
    },
  });
  const { refetch } = query;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void refetch();
    });
    return () => sub.remove();
  }, [refetch]);
  return query;
}

export function AppStatusGate({ children }: { children: ReactNode }) {
  const status = useAppStatus();
  const [dismissed, setDismissed] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    AsyncStorage.getItem(DISMISSED_KEY)
      .then((v) => setDismissed(v))
      .catch(() => setDismissed(null));
  }, []);

  const gate: AppGate = status.data ? decideAppGate(status.data, platform, installedAppVersion()) : { kind: "open" };

  if (gate.kind === "maintenance") {
    return (
      <MaintenanceScreen
        messageEn={gate.messageEn}
        messageAr={gate.messageAr}
        checking={status.isFetching}
        onRetry={() => void status.refetch()}
      />
    );
  }
  if (gate.kind === "updateRequired") return <UpdateRequiredScreen />;

  const offerUpdate = gate.kind === "updateAvailable" && dismissed !== undefined && dismissed !== gate.latest;
  return (
    <>
      {children}
      {offerUpdate ? (
        <UpdateAvailableBanner
          onUpdate={() => void Linking.openURL(STORE_URLS[platform]).catch(() => undefined)}
          onDismiss={() => {
            setDismissed(gate.latest);
            void AsyncStorage.setItem(DISMISSED_KEY, gate.latest).catch(() => undefined);
          }}
        />
      ) : null}
    </>
  );
}

function FullScreen({ testID, icon, title, body, bodyIsRaw, children }: {
  testID: string;
  icon: IconName;
  title: string;
  body: string;
  bodyIsRaw?: boolean;
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View testID={testID} style={[styles.root, { backgroundColor: t.color.paper }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.badge, { backgroundColor: t.color.surface2 }]}>
          <Icon name={icon} size={30} color={t.color.primary} />
        </View>
        <Text style={[styles.title, { color: t.color.ink }]}>{title}</Text>
        <Text raw={bodyIsRaw} style={[styles.body, { color: t.color.muted }]}>
          {body}
        </Text>
        <View style={styles.actions}>{children}</View>
      </ScrollView>
    </View>
  );
}

export function MaintenanceScreen({ messageEn, messageAr, checking, onRetry }: {
  messageEn: string;
  messageAr: string;
  checking: boolean;
  onRetry: () => void;
}) {
  const { language } = useI18n();
  const custom = (language === "ar" ? messageAr || messageEn : messageEn || messageAr).trim();
  return (
    <FullScreen
      testID="maintenance-screen"
      icon="settings"
      title="We'll be right back"
      body={custom || "TalentSouq is down for a short update. Your data is safe. Please try again in a few minutes."}
      bodyIsRaw={Boolean(custom)}
    >
      <Button label="Try again" onPress={onRetry} loading={checking} fill />
    </FullScreen>
  );
}

export function UpdateRequiredScreen() {
  return (
    <FullScreen
      testID="update-required-screen"
      icon="shield"
      title="Update required"
      body="This version of TalentSouq is no longer supported. Please update to keep using the app."
    >
      <Button
        label={platform === "ios" ? "Update on the App Store" : "Update on Google Play"}
        onPress={() => void Linking.openURL(STORE_URLS[platform]).catch(() => undefined)}
        fill
      />
    </FullScreen>
  );
}

function UpdateAvailableBanner({ onUpdate, onDismiss }: { onUpdate: () => void; onDismiss: () => void }) {
  const t = useTheme();
  return (
    <View
      testID="update-available-banner"
      style={[styles.banner, { backgroundColor: t.color.surface, borderColor: t.color.line }]}
    >
      <Text style={[styles.bannerText, { color: t.color.ink }]}>A new version of TalentSouq is available.</Text>
      <View style={styles.bannerActions}>
        <Button label="Not now" variant="ghost" size="sm" onPress={onDismiss} />
        <Button label="Update" size="sm" onPress={onUpdate} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  title: { fontSize: 22, fontWeight: "700", textAlign: "center" },
  body: { fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 320 },
  actions: { marginTop: 10, width: "100%", maxWidth: 320 },
  banner: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 32,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },
  bannerText: { fontSize: 15, fontWeight: "600" },
  bannerActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
});
