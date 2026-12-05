import { Linking, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "../ui/Text";
import { Button } from "../ui/Button";
import { Icon, type IconName } from "../ui/Icon";
import { SkylineArt } from "./SkylineArt";
import { LINKS } from "../lib/links";
import { Wordmark } from "../ui/Wordmark";

// The skyline artwork lives HERE and only here.
//
// It used to be rendered full-bleed behind body copy on 21 screens, where a
// photograph competed with every card, chip and label on top of it. On a brand
// page it does the opposite job: it is the content, there is nothing to compete
// with, and it carries the Gulf identity that the rest of the app now expresses
// through type and colour instead. It is drawn now rather than shipped as a
// bitmap — see `SkylineArt`.
const MARK_LIGHT = require("../../assets/images/ts-mark.png");
const MARK_FOREST = require("../../assets/images/ts-mark-forest.png");
const MARK_DARK = require("../../assets/images/ts-mark-ondark.png");

/** RN's `StyleSheet.absoluteFillObject` is missing from this version's types. */
const FILL = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 } as const;

function Value({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.ms, alignItems: "flex-start" }}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: t.radius.md,
          backgroundColor: t.color.primaryTint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={t.icon.md} color={t.color.onPrimaryTint} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          style={{
            fontFamily: t.font.family.uiBold,
            fontSize: t.font.size.title,
            lineHeight: t.font.line.title,
          }}
        >
          {title}
        </Text>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {body}
        </Text>
      </View>
    </View>
  );
}

export function AboutScreen() {
  const t = useTheme();
  const i18n = useI18n();
  const { isRTL } = i18n;
  // `t.mode` alone, never the OS scheme: the app has its own light/dark
  // setting, and honouring the system here while every token came from the
  // theme is what painted a dark hero behind dark text on a light page.
  const isDark = t.mode === "dark";
  const version = Constants.expoConfig?.version ?? "1.0.0";

  const open = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      {/* This screen deliberately does NOT use <Screen>/<TabScreen>: it needs a
          full-bleed hero, so horizontal padding is applied per-section instead. */}
      <ScrollView contentContainerStyle={{ paddingBottom: t.spacing.xxl }}>
        <View style={{ height: 260 }}>
          <SkylineArt height={260} />
          {/* Scrim: the silhouette is deliberately pale, but the wordmark sits
              over its densest part, so text needs a guaranteed floor in both
              themes. Lighter than it was — the art is drawn to be sat on. */}
          <View
            style={{
              ...FILL,
              backgroundColor: isDark ? "rgba(9,14,16,0.42)" : "rgba(241,244,246,0.46)",
            }}
          />
          <View
            style={{
              ...FILL,
              justifyContent: "flex-end",
              padding: t.screenPadding,
              gap: t.spacing.sm,
            }}
          >
            <Image
              source={isDark ? MARK_DARK : t.design === "refresh" ? MARK_FOREST : MARK_LIGHT}
              contentFit="contain"
              style={{ width: 56, height: 56 }}
              accessibilityIgnoresInvertColors
            />
            {/* raw: a brand name must never be run through the translation table */}
            <Wordmark size={t.font.size.display} style={{ lineHeight: t.font.line.display, letterSpacing: t.font.tracking.display }} />
            <Text style={{ color: t.color.muted, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>
              Hiring across the Gulf and Syria, without the noise.
            </Text>
          </View>
        </View>

        <View style={{ padding: t.screenPadding, gap: t.blockGap }}>
          {/* Deliberately <Text>, not <Prose>: Prose renders `raw` because it
              carries user-supplied content (job and company descriptions) that
              must never be run through the translation table. This is UI copy,
              so it should translate. */}
          <View style={{ gap: t.spacing.ms }}>
            <Text style={{ fontSize: t.font.size.body, lineHeight: t.font.line.body, color: t.color.ink }}>
              TalentSouq connects people looking for work with the companies hiring across the UAE, Saudi Arabia, the wider Gulf and Syria.
            </Text>
            <Text style={{ fontSize: t.font.size.body, lineHeight: t.font.line.body, color: t.color.muted }}>
              We built it because hiring in the region still runs on scattered inboxes, forwarded CVs and messages that go nowhere. A marketplace should be clearer than that.
            </Text>
          </View>

          <View style={{ height: 1, backgroundColor: t.color.line }} />

          <View style={{ gap: t.spacing.lg }}>
            <Value
              icon="people"
              title="Both sides, one place"
              body="Seekers and employers work from the same marketplace, so a role and the right person are never more than a match apart."
            />
            <Value
              icon="verified"
              title="Real status, always"
              body="Every application shows where it stands — submitted, under review, shortlisted or closed. No silence."
            />
            <Value
              icon="globe"
              title="Built for the region"
              body="Arabic and English throughout, Gulf salary conventions, and the visa and location fields hiring here actually depends on."
            />
          </View>

          <View style={{ height: 1, backgroundColor: t.color.line }} />

          <View style={{ gap: t.spacing.sm }}>
            <Button label="Privacy Policy" variant="secondary" icon="doc" onPress={() => open(LINKS.privacy)} />
            <Button label="Terms of Service" variant="secondary" icon="doc" onPress={() => open(LINKS.terms)} />
            <Button label="Contact us" variant="ghost" icon="message" onPress={() => open(LINKS.contact)} />
          </View>

          <Text
            raw
            style={{
              color: t.color.subtle,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            {`${i18n.t("Version {version}", { version })} · by Triovate`}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
