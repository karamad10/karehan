import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Checkbox, Icon, Text } from "../ui";
import { HeroPanel, HeroChip, HeroDivider, HERO_DIM, HERO_VEIL } from "../ui/HeroPanel";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMatchIntent } from "../profile/useMatchIntent";
import { useRunMatch } from "../profile/useRunMatch";
import type { MatchAudience } from "@talentsouq/shared";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function daysUntil(target: number, now: number): number {
  return Math.max(1, Math.ceil((target - now) / (24 * 60 * 60 * 1000)));
}

/**
 * The top of the TalentAI tab.
 *
 * This used to be a `SectionCard` — the same white card with the same hairline
 * as the six other blocks under it. The tab read as a settings page for a
 * feature rather than a place the feature lives, and the one control that
 * actually does something (run a match) had no more weight than a tips list.
 *
 * On the brand panel it is unmistakably the subject of the screen, and the
 * three things a user comes here to do — see what the companion is looking for,
 * run it, and decide whether it runs weekly — sit together instead of being
 * spread down a stack.
 */
export function CompanionHero({
  audience,
  matchCount,
  bestScore,
}: {
  audience: MatchAudience;
  matchCount: number;
  bestScore: number | null;
}) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const router = useRouter();
  const { data, isLoading, setEnabled } = useMatchIntent(audience);
  const run = useRunMatch(audience);
  const openSetup = () =>
    router.push(audience === "seeker" ? "/(seeker)/companion-setup" : "/(employer)/companion-setup");

  // Snapshot "now" once (pure during render); day-granularity is all the
  // cooldown needs.
  const [now] = useState(() => Date.now());
  const parsed = data?.parsed ?? null;
  const configured = !!parsed;

  // 1 manual run / 7 days. Skipped in dev builds so the button stays tappable
  // while testing; the server still enforces it in release.
  const last = data?.lastManualMatchAt ? new Date(data.lastManualMatchAt).getTime() : 0;
  const cooldownActive = !__DEV__ && !!last && now - last < WEEK_MS;
  const cooldownDays = cooldownActive ? daysUntil(last + WEEK_MS, now) : 0;

  const onHero = { color: t.color.onPrimary } as const;
  const dim = { color: t.color.onPrimary, opacity: HERO_DIM } as const;
  const row = isRTL ? ("row-reverse" as const) : ("row" as const);

  /**
   * The headline states what the companion currently knows, in the user's
   * terms. "Your companion is set up" — the old line — describes the app's
   * state, not theirs; this describes the result they came to see.
   */
  const headline = !configured
    ? tr("Let's tune your search")
    : matchCount > 0
      ? audience === "seeker"
        ? tr(matchCount === 1 ? "1 role worth a look" : "{count} roles worth a look", { count: matchCount })
        : tr(matchCount === 1 ? "1 candidate worth a look" : "{count} candidates worth a look", { count: matchCount })
      : tr("Standing by for new matches");

  const subline = !configured
    ? audience === "seeker"
      ? tr("Answer a few questions and TalentAI will watch the market for roles that fit you.")
      : tr("Answer a few questions and TalentAI will watch for candidates who fit your roles.")
    : bestScore !== null
      ? tr("Best fit {percent}%", { percent: Math.round(bestScore * 100) })
      : tr("Run a search to see what's out there.");

  return (
    <HeroPanel glow>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm }}>
        <Icon name="ai" size={t.icon.md} color={t.color.onPrimary} />
        <HeroChip label={tr("TalentAI")} />
      </View>

      <View style={{ gap: 4 }}>
        <Text
          raw
          style={{
            ...onHero,
            fontSize: t.font.size.display,
            lineHeight: t.font.line.display,
            fontFamily: t.font.family.display,
          }}
        >
          {headline}
        </Text>
        <Text raw style={{ ...dim, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {subline}
        </Text>
      </View>

      {/* What it is matching on, in the AI's own words. Shown rather than
          hidden behind "Edit", because a matcher you cannot inspect is a
          matcher you cannot trust when it gets something wrong.

          The panel is a veil of `onPrimary` over the brand ground — the same
          construction HeroChip uses — rather than a hardcoded white, which
          would be right in light mode and wrong in dark, where `onPrimary` is a
          near-black. */}
      {parsed ? (
        <View style={{ borderRadius: t.radius.md, overflow: "hidden" }}>
          <View
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: t.color.onPrimary,
              opacity: HERO_VEIL,
            }}
          />
          <View style={{ padding: t.spacing.sm, gap: 4 }}>
            <Text
              raw
              style={{
                ...onHero,
                fontSize: t.font.size.micro,
                lineHeight: t.font.line.micro,
                fontFamily: t.font.family.uiBold,
              }}
            >
              {tr("Looking for")}
            </Text>
            <Text raw style={{ ...onHero, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
              {parsed.summary}
            </Text>
          </View>
        </View>
      ) : null}

      <HeroDivider />

      {!configured && !isLoading ? (
        <Button label="Set up your companion" icon="premium" variant="onPrimary" onPress={openSetup} />
      ) : (
        <View style={{ gap: t.spacing.sm }}>
          <Button
            label={
              cooldownActive
                ? tr(cooldownDays === 1 ? "Next search in 1 day" : "Next search in {count} days", { count: cooldownDays })
                : audience === "seeker"
                  ? "Find roles now"
                  : "Find candidates now"
            }
            icon="search"
            variant="onPrimary"
            loading={run.isPending}
            disabled={cooldownActive || run.isPending || isLoading}
            onPress={() => run.mutate()}
          />

          {run.data?.status === "rate_limited" ? (
            <Text raw style={{ ...dim, fontSize: t.font.size.meta }}>
              {tr("You've used this week's search — weekly matches will keep arriving.")}
            </Text>
          ) : run.data?.status === "ok" && run.data.empty ? (
            <Text raw style={{ ...dim, fontSize: t.font.size.meta }}>
              {tr("Nothing new right now. We'll keep looking.")}
            </Text>
          ) : null}

          <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between", gap: t.spacing.sm }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Checkbox
                label={data?.enabled ? "Weekly matches on" : "Send me weekly matches"}
                value={data?.enabled ?? false}
                loading={setEnabled.isPending}
                disabled={setEnabled.isPending}
                onValueChange={(v) => setEnabled.mutate(v)}
                tone="onPrimary"
              />
            </View>
            <Text
              onPress={openSetup}
              style={{
                ...onHero,
                fontSize: t.font.size.meta,
                lineHeight: t.font.line.meta,
                fontFamily: t.font.family.uiBold,
                textDecorationLine: "underline",
              }}
            >
              Edit
            </Text>
          </View>
        </View>
      )}
    </HeroPanel>
  );
}
