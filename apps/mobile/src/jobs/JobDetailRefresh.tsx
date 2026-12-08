import { type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display, Icon, Text } from "../ui";
import { tapLight } from "../lib/haptics";

/** Days since `iso` as a short stat value: "Today", "1 day ago", "12 days ago"; null past 60 days. */
export function ageLabel(iso: string | null | undefined, tr: (k: string, v?: Record<string, string | number>) => string): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return null;
  const days = Math.floor((Date.now() - then) / 864e5);
  if (days <= 0) return tr("Today");
  if (days === 1) return tr("1 day ago");
  if (days <= 60) return tr("{n} days ago", { n: days });
  return null;
}

/** A small-caps section label with a rule running to the edge: "ABOUT THE ROLE ———". */
function SectionRule({ label }: { label: string }) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  return (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.ms }}>
      <Text
        raw
        style={{ color: t.color.accentDeep, fontSize: t.font.size.micro, lineHeight: t.font.line.micro, letterSpacing: 1.2, fontFamily: t.font.family.uiBold }}
      >
        {tr(label).toUpperCase()}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: t.color.line }} />
    </View>
  );
}

export function Section({ label, children }: { label: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: t.spacing.sm }}>
      <SectionRule label={label} />
      {children}
    </View>
  );
}

type Stat = { value: string; label: string };

type Block = { heading: string | null; lines: string[]; list: boolean };

/**
 * Splits a plain-text description into blocks at blank lines. A block whose
 * first line is short and unpunctuated ("Responsibilities", "Requirements:")
 * becomes its own section; "- " / "• " / "* " lines are list items.
 */
export function descriptionBlocks(text: string): Block[] {
  return text
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((chunk) => chunk.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length)
    .map((lines) => {
      const first = lines[0];
      const isHeading = lines.length > 1 && first.length <= 40 && !/[.!?،]$/.test(first) && !/^[-•*]/.test(first);
      const rest = isHeading ? lines.slice(1) : lines;
      const list = rest.every((l) => /^[-•*]\s+/.test(l));
      return {
        heading: isHeading ? first.replace(/:$/, "") : null,
        lines: list ? rest.map((l) => l.replace(/^[-•*]\s+/, "")) : rest,
        list,
      };
    });
}

/**
 * Refresh job page: an editorial layout. Company tile and line, the title in
 * the display face, a ruled row of up to three facts (salary · match ·
 * posted), then the description and skills under small-caps section rules.
 * The pinned bar is a square Save button and the apply action.
 */
export function JobDetailRefresh({
  title,
  companyName,
  companyLogo,
  where,
  meta,
  stats,
  description,
  descriptionNote,
  skills,
  companyAbout,
  companyAboutLabel,
  bookmarked,
  onBookmark,
  onShare,
  apply,
  footer,
}: {
  title: string;
  companyName?: string | null;
  companyLogo?: string | null;
  where: string;
  meta: string;
  stats: Stat[];
  description?: string | null;
  descriptionNote?: string | null;
  skills: string[];
  companyAbout?: string | null;
  companyAboutLabel: string;
  bookmarked: boolean;
  onBookmark: () => void;
  onShare: () => void;
  /** The apply action (or the applied status) for the pinned bar. */
  apply: ReactNode;
  /** Report/block link and similar jobs, after the sections. */
  footer?: ReactNode;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const insets = useSafeAreaInsets();
  const row = i18n.isRTL ? "row-reverse" : "row";
  const textAlign = i18n.isRTL ? "right" : "left";
  const body = { color: t.color.ink, fontSize: t.font.size.body, lineHeight: 24, textAlign } as const;
  const TILE = 48;

  return (
    <View style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.lg, paddingBottom: 120 }}
      >
        <View style={{ gap: t.spacing.md }}>
          {/* Company tile and line, with Share at the far end. */}
          <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.ms }}>
            <View
              style={{
                width: TILE,
                height: TILE,
                borderRadius: t.radius.xs,
                borderWidth: companyLogo ? 1 : 0,
                borderColor: t.color.line,
                backgroundColor: companyLogo ? "#FFFFFF" : t.color.primary,
                alignItems: "center",
                justifyContent: "center",
                padding: companyLogo ? 5 : 0,
                overflow: "hidden",
              }}
            >
              {companyLogo ? (
                <Image source={{ uri: companyLogo }} contentFit="contain" transition={150} style={{ width: "100%", height: "100%" }} />
              ) : (
                <Text raw style={{ fontSize: 22, lineHeight: 28, color: t.color.onPrimary, fontFamily: t.font.family.display }}>
                  {(companyName?.[0] ?? "•").toUpperCase()}
                </Text>
              )}
            </View>
            <Text raw numberOfLines={2} style={{ flex: 1, color: t.color.muted, fontSize: t.font.size.body, lineHeight: t.font.line.body, textAlign }}>
              {where}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("Share")} onPress={onShare} hitSlop={12}>
              <Icon name="link" size={t.icon.md} color={t.color.ink} />
            </Pressable>
          </View>

          <View style={{ gap: 4 }}>
            <Display raw style={{ fontSize: t.font.size.display, lineHeight: t.font.line.display, textAlign }}>
              {title}
            </Display>
            {meta ? (
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.body, lineHeight: t.font.line.body, textAlign }}>
                {meta}
              </Text>
            ) : null}
          </View>

          {/* Facts: value over a small-caps label, columns split by hairlines, ruled below. */}
          {stats.length ? (
            <View
              style={{
                flexDirection: row,
                borderBottomWidth: 1,
                borderBottomColor: t.color.line,
                paddingBottom: t.spacing.md,
              }}
            >
              {stats.map((s, i) => (
                <View
                  key={s.label}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    gap: 2,
                    paddingHorizontal: i === 0 ? 0 : t.spacing.ms,
                    [i18n.isRTL ? "borderRightWidth" : "borderLeftWidth"]: i === 0 ? 0 : 1,
                    borderColor: t.color.line,
                    alignItems: i18n.isRTL ? "flex-end" : "flex-start",
                  }}
                >
                  <Text raw numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color: t.color.ink, fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiMedium }}>
                    {s.value}
                  </Text>
                  <Text raw style={{ color: t.color.accentDeep, fontSize: t.font.size.micro, lineHeight: t.font.line.micro, letterSpacing: 1.2, fontFamily: t.font.family.uiBold }}>
                    {i18n.t(s.label).toUpperCase()}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {description
          ? (() => {
              // Unheaded blocks at the top are "About the role"; each headed
              // block ("Responsibilities") gets its own ruled section.
              const blocks = descriptionBlocks(description);
              const groups: { label: string; blocks: Block[] }[] = [];
              for (const b of blocks) {
                if (b.heading || !groups.length) groups.push({ label: b.heading ?? "About the role", blocks: [{ ...b, heading: null }] });
                else groups[groups.length - 1].blocks.push(b);
              }
              return groups.map((g, gi) => (
                <Section key={`${g.label}-${gi}`} label={g.label}>
                  <View style={{ gap: t.spacing.sm }}>
                    {g.blocks.map((b, bi) =>
                      b.list ? (
                        <View key={bi} style={{ gap: 6 }}>
                          {b.lines.map((l, li) => (
                            <Text raw key={li} style={body}>{l}</Text>
                          ))}
                        </View>
                      ) : (
                        <Text raw key={bi} style={body}>{b.lines.join("\n")}</Text>
                      ),
                    )}
                  </View>
                  {gi === 0 && descriptionNote ? (
                    <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>{descriptionNote}</Text>
                  ) : null}
                </Section>
              ));
            })()
          : null}

        {skills.length ? (
          <Section label="Skills">
            <Text raw style={body}>
              {skills.map((s, i) => (
                <Text raw key={s}>
                  {i ? <Text raw style={{ color: t.color.accent }}>{"  •  "}</Text> : null}
                  {s}
                </Text>
              ))}
            </Text>
          </Section>
        ) : null}

        {companyAbout ? (
          <Section label={companyAboutLabel}>
            <Text raw style={body}>{companyAbout}</Text>
          </Section>
        ) : null}

        {footer}
      </ScrollView>

      {/* Pinned: square Save, then the apply action filling the rest. */}
      <View
        style={{
          flexDirection: row,
          alignItems: "center",
          gap: t.spacing.ms,
          paddingHorizontal: t.screenPadding,
          paddingTop: t.spacing.sm,
          paddingBottom: Math.max(insets.bottom, t.spacing.sm),
          backgroundColor: t.color.paper,
          borderTopColor: t.color.line,
          borderTopWidth: 1,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t(bookmarked ? "Job saved" : "Save job")}
          accessibilityState={{ selected: bookmarked }}
          onPress={() => {
            tapLight();
            onBookmark();
          }}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: t.radius.xs,
            borderWidth: 1,
            borderColor: t.color.primary,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Icon name={bookmarked ? "bookmarkFilled" : "bookmark"} size={t.icon.md} color={bookmarked ? t.color.accent : t.color.primary} />
        </Pressable>
        <View style={{ flex: 1 }}>{apply}</View>
      </View>
    </View>
  );
}

