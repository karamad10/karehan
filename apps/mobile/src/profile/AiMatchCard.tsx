import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { SectionCard, Button, Checkbox, Chip, Text, Icon } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMatchIntent } from "./useMatchIntent";
import { useRunMatch } from "./useRunMatch";
import type { MatchAudience } from "@talentsouq/shared";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function daysUntil(iso: string, now: number): number {
  return Math.max(1, Math.ceil((new Date(iso).getTime() - now) / (24 * 60 * 60 * 1000)));
}

// The AI companion: a guided questionnaire → a clear "you're set up" state with
// two obvious actions (run now, or weekly). Shared by seeker + employer.
export function AiMatchCard({ audience }: { audience: MatchAudience }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { data, isLoading, setEnabled } = useMatchIntent(audience);
  const run = useRunMatch(audience);
  const router = useRouter();
  const openSetup = () => router.push(audience === "seeker" ? "/(seeker)/companion-setup" : "/(employer)/companion-setup");
  // Snapshot "now" once (pure during render); good enough for a day-granularity cooldown.
  const [now] = useState(() => Date.now());

  const parsed = data?.parsed ?? null;
  const configured = !!parsed;

  // Cooldown for "Show me jobs now" (1 run / 7 days). Skipped in dev builds so
  // the button is tappable while testing locally (the server still enforces the
  // limit in production release builds).
  const last = data?.lastManualMatchAt ? new Date(data.lastManualMatchAt).getTime() : 0;
  const cooldownActive = !__DEV__ && !!last && now - last < WEEK_MS;
  const cooldownDays = cooldownActive ? daysUntil(new Date(last + WEEK_MS).toISOString(), now) : 0;

  const box = { backgroundColor: t.color.surface2, borderRadius: t.radius.md, padding: t.spacing.sm, gap: 6 } as const;

  // --- First-time: invite them into the guided setup ---
  if (!configured && !isLoading) {
    return (
      <SectionCard label="AI job companion" icon="premium">
        <View style={{ gap: t.spacing.sm }}>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {tr(
              audience === "seeker"
                ? "Answer a few quick questions and your AI companion finds matching roles — and helps build your CV."
                : "Answer a few quick questions and your AI companion surfaces matching candidates.",
            )}
          </Text>
          <Button label="Set up your companion" icon="premium" onPress={openSetup} />
        </View>
      </SectionCard>
    );
  }

  if (isLoading || !parsed) {
    return (
      <SectionCard label="AI job companion" icon="premium">
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{tr("Loading…")}</Text>
      </SectionCard>
    );
  }

  // --- Configured: confirmation + actions ---
  const runResult = run.data;
  return (
    <SectionCard label="AI job companion" icon="premium" action="Edit" onAction={openSetup}>
      <View style={{ gap: t.spacing.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="verified" size={16} color={t.color.primary} />
          <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, fontFamily: t.font.family.uiBold }}>
            {tr("Your companion is set up")}
          </Text>
        </View>

        <View style={box}>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>
            {tr("MATCHING YOU ON")}
          </Text>
          <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body }}>{parsed.summary}</Text>
          {parsed.skills.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
              {parsed.skills.slice(0, 8).map((s) => (
                <Chip key={s.term} label={s.term} />
              ))}
            </View>
          ) : null}
        </View>

        {/* Primary action — run now (rate-limited) */}
        <Button
          label={cooldownActive ? `Available in ${cooldownDays} day${cooldownDays === 1 ? "" : "s"}` : "Show me jobs now"}
          icon="search"
          loading={run.isPending}
          disabled={cooldownActive || run.isPending}
          onPress={() => run.mutate()}
        />

        {/* Run feedback */}
        {runResult?.status === "rate_limited" ? (
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {tr("You've used this week's search — check back soon for fresh matches.")}
          </Text>
        ) : runResult?.status === "ok" && runResult.empty ? (
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {tr("No new matches right now — we'll keep looking.")}
          </Text>
        ) : runResult?.status === "ok" && !runResult.empty ? (
          <Text raw style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
            {tr("Fresh matches below ↓")}
          </Text>
        ) : null}

        {/* Weekly toggle with a clear status line */}
        <Checkbox
          label={data?.enabled ? "Weekly matches: on" : "Also send me weekly matches"}
          value={data?.enabled ?? false}
          loading={setEnabled.isPending}
          disabled={setEnabled.isPending}
          onValueChange={(v) => setEnabled.mutate(v)}
        />
      </View>
    </SectionCard>
  );
}
