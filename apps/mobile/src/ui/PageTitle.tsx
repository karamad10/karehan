import { useRouter } from "expo-router";
import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display, Text } from "./Text";
import { Icon } from "./Icon";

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
  return (
    <View
      style={{
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: t.spacing.md,
        marginBottom: t.spacing.xs,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        {back ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={i18n.t("Back")}
            onPress={() => (router.canGoBack() ? router.back() : undefined)}
            hitSlop={12}
            style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 2, alignSelf: i18n.isRTL ? "flex-end" : "flex-start" }}
          >
            <Icon name={i18n.isRTL ? "chevronRight" : "chevronLeft"} size={t.icon.xs} color={t.color.primary} />
            <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>Back</Text>
          </Pressable>
        ) : eyebrow ? (
          <Text
            numberOfLines={1}
            style={{
              color: t.color.muted,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
            }}
          >
            {eyebrow}
          </Text>
        ) : null}
        <Display
          numberOfLines={singleLine ? 1 : 2}
          adjustsFontSizeToFit={singleLine}
          minimumFontScale={0.7}
          style={{ color: t.color.ink }}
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
      {/* -4 re-centres the 40pt header action against the title block. The
          old +2 was tuned for a 28pt glyph; without this the larger tap
          target would visibly drop every header icon in the app. */}
      {right ? <View style={{ marginTop: -4 }}>{right}</View> : null}
    </View>
  );
}
