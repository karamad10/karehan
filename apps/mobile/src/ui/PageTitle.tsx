import { useRouter, useSegments } from "expo-router";
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display, Text } from "./Text";
import { Icon } from "./Icon";

/** Height of the header strip: the captioned header icons (HeaderIconButton). */
export const HEADER_STRIP = 46;
/** Space between the status bar and the strip, and under the icons to the rule. */
export const STRIP_TOP = 4;
export const STRIP_BOTTOM = 6;

/** The pages the header icons open (Messages, Feed, Alerts). */
const HEADER_PAGES = new Set(["messages", "feed", "notifications"]);

/** The tab screens; any other route is pushed on top of one and gets a Back link. */
const TAB_ROUTES = new Set(["home", "jobs", "applications", "matches", "profile", "applicants"]);

/** Test doubles of expo-router often leave this out; a screen there is simply not "pushed". */
const useRouteSegments: () => string[] = typeof useSegments === "function" ? (useSegments as () => string[]) : () => [];

type HeaderRight = (base: string) => ReactNode;
let pushedHeaderRight: HeaderRight | null = null;
/**
 * The header icons a pushed screen shows by default (messages, feed, alerts).
 * Registered once by the app root rather than imported here, because the
 * icons read live counts through data hooks and the UI kit stays free of them.
 */
export function registerPushedHeaderRight(render: HeaderRight) {
  pushedHeaderRight = render;
}
/** The registered header icons for a role's base path, or nothing in tests. */
export function pushedHeaderRightFor(base: string): ReactNode {
  return pushedHeaderRight ? pushedHeaderRight(base) : null;
}

/**
 * The screen header.
 *
 * This component previously accepted `title` and `eyebrow` and rendered
 * NEITHER — only a 34px logo mark, with `title` used solely as an
 * accessibilityLabel. Because <TabScreen> makes it every tab header, the
 * consequence was that no tab screen displayed its own name and no type larger
 * than 17px existed anywhere the user actually spends time. The app had no
 * focal point at all, and eight screens opened with an identical brand bar.
 *
 * It now renders the title it is given. This is the single highest-leverage
 * change in the redesign.
 */
export function PageTitle({
  title,
  eyebrow,
  right,
  singleLine = false,
  back = false,
}: {
  title: string;
  eyebrow?: string;
  right?: ReactNode;
  /**
   * A screen pushed from the header icons (Messages, Feed, Alerts): a "Back"
   * link takes the eyebrow's place, so the title and the icons sit exactly
   * where they sit on the tab it came from and the switch reads as one page.
   */
  back?: boolean;
  /** Keep the title to one line, shrinking it to fit (the Home greetings). */
  singleLine?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  // A pushed screen (not one of the tabs) gets the same header as the tab it
  // came from: Back where the eyebrow sits, the icons where they always are,
  // so the title never moves when a screen opens.
  const segments = useRouteSegments();
  const leaf = segments[segments.length - 1] ?? "";
  const group = segments.find((s) => s.startsWith("(")) ?? "";
  const pushed = !!leaf && !TAB_ROUTES.has(leaf) && (group === "(seeker)" || group === "(employer)");
  // Messages, Feed and Alerts are reached from the header icons, which stay
  // on screen: tapping another icon or a tab is the way out, so no Back.
  const showBack = (back || pushed) && !HEADER_PAGES.has(leaf);
  const rightNode = right ?? (pushed && pushedHeaderRight ? pushedHeaderRight(`/${group}`) : null);
  const row = i18n.isRTL ? "row-reverse" : "row";
  return (
    <View style={{ gap: t.spacing.md, marginBottom: t.spacing.xs }}>
      {/* The top strip: Back (on pushed screens) and the header icons, one
          fixed height on every screen. The eyebrow and title get the full
          width underneath, at the same height whether a screen has icons or not. */}
      <View
        style={{
          flexDirection: row,
          alignItems: "center",
          justifyContent: "space-between",
          gap: t.spacing.md,
          minHeight: HEADER_STRIP,
          // Full bleed: the strip runs edge to edge under the status bar, ruled
          // off from the page, instead of floating inside the page margin.
          marginHorizontal: -t.screenPadding,
          marginTop: -(t.screenPadding - STRIP_TOP),
          paddingHorizontal: t.screenPadding,
          paddingBottom: STRIP_BOTTOM,
          borderBottomWidth: 1,
          borderBottomColor: t.color.line,
        }}
      >
        {/* Back sits on the same line as the icon captions (bottom of the
            strip), so the strip reads as one row. */}
        <View style={{ flex: 1, minWidth: 0, alignSelf: rightNode ? "flex-end" : "center", paddingBottom: rightNode ? 2 : 0, alignItems: i18n.isRTL ? "flex-end" : "flex-start" }}>
          {showBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={i18n.t("Back")}
              onPress={() => (router.canGoBack() ? router.back() : undefined)}
              hitSlop={12}
              style={{ flexDirection: row, alignItems: "center", gap: 2 }}
            >
              <Icon name={i18n.isRTL ? "chevronRight" : "chevronLeft"} size={t.icon.xs} color={t.color.primary} />
              <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>Back</Text>
            </Pressable>
          ) : null}
        </View>
        {rightNode}
      </View>
      <View style={{ gap: 2 }}>
        {/* The eyebrow ("Welcome", "Account") sits right above the title it
            belongs to, not up in the icon strip. */}
        {!showBack && eyebrow ? (
          <Text
            numberOfLines={1}
            style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, textAlign: i18n.isRTL ? "right" : "left" }}
          >
            {eyebrow}
          </Text>
        ) : null}
        {/* Never broken mid-word: a one-word title ("Notifications") stays on
            one line and shrinks to fit the width it has; longer ones get two
            lines and shrink too before a word would split. */}
        <Display
          numberOfLines={singleLine || !/\s/.test(title.trim()) ? 1 : 2}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ color: t.color.ink, textAlign: i18n.isRTL ? "right" : "left" }}
        >
          {title}
          {/* "The dot": the orange full stop TalentSouq shares with Triovate's
              logo (report RPT-2026-014). Decorative, like the dot on the mark —
              `accent` never carries meaning or text. The website ends its
              headlines the same way (components/brand-stop.tsx). */}
          <Text raw style={{ color: t.color.accent }}>
            .
          </Text>
        </Display>
      </View>
    </View>
  );
}
