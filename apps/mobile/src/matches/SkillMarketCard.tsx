import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, EmptyState, ErrorState, SectionCard, SkeletonList, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Meter, SkillMeterRow } from "./Meters";
import { useSkillMarket, type SkillMarketResult } from "./useSkillMarket";
import type { MatchAudience, SkillMarket } from "@talentsouq/shared";

/**
 * What the market is asking for, and how well the viewer answers it.
 *
 * The rest of this tab is the matcher's opinion — here are five things we think
 * you'll like. This is the ground underneath that opinion, and it is the same
 * computation read from either end:
 *
 *   Seeker   — demand is every live job, supply is their own profile. The
 *              actionable half is the gap list: skills a lot of open roles ask
 *              for that they have not listed. Each one is a concrete edit that
 *              changes which roles they surface in.
 *   Employer — demand is their own open roles, supply is the candidate pool.
 *              The actionable half is scarcity: which requirement the market
 *              cannot answer, i.e. which line in the job spec is why the role
 *              is not filling.
 *
 * Every figure is a share of a stated sample. "Across 200 live roles" is on the
 * card on purpose — this is a read of a sample, not a census, and it should
 * never be able to be mistaken for one.
 */
export function SkillMarketCard({ audience }: { audience: MatchAudience }) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useSkillMarket(audience);
  const row = isRTL ? ("row-reverse" as const) : ("row" as const);

  const market = data?.market;
  const isSeeker = audience === "seeker";

  const openSkills = () => router.push("/(seeker)/p-skills");
  const openJobsFor = (skill: string) =>
    router.push({ pathname: "/(seeker)/jobs", params: { q: skill } });

  if (isLoading) {
    return (
      <SectionCard label={isSeeker ? "Skill demand" : "Talent supply"} icon="chart">
        <SkeletonList count={3} />
      </SectionCard>
    );
  }

  if (isError) {
    return (
      <SectionCard label={isSeeker ? "Skill demand" : "Talent supply"} icon="chart">
        <ErrorState onRetry={refetch} />
      </SectionCard>
    );
  }

  if (!market || market.demandSample === 0 || market.top.length === 0) {
    return (
      <SectionCard label={isSeeker ? "Skill demand" : "Talent supply"} icon="chart">
        <EmptyState
          icon="chart"
          title={isSeeker ? "Not enough live roles yet" : "No open roles to analyse"}
          body={
            isSeeker
              ? "Once more employers post roles, you'll see which skills they ask for most."
              : "Post a role with required skills and you'll see how much of the talent pool can answer it."
          }
        />
      </SectionCard>
    );
  }

  return (
    <SectionCard label={isSeeker ? "Skill demand" : "Talent supply"} icon="chart">
      {isSeeker ? <SeekerReadout market={market} /> : <EmployerReadout data={data!} />}

      <View style={{ gap: t.spacing.ms }}>
        <Text
          raw
          style={{
            color: t.color.subtle,
            fontSize: t.font.size.micro,
            lineHeight: t.font.line.micro,
            fontFamily: t.font.family.uiBold,
          }}
        >
          {isSeeker
            ? tr("Most asked for, across {count} live roles", { count: market.demandSample })
            : tr("Your requirements, across {count} open roles", { count: market.demandSample })}
        </Text>

        {market.top.map((skillRow) => (
          <SkillMeterRow
            key={skillRow.skill}
            skill={skillRow.skill}
            // The bar says what its caption says. For an employer that is supply
            // ("0 of 36" candidates), so it must be drawn from supply: it used to
            // be the skill's demand share, and "0 of 36" sat beside a full bar.
            share={isSeeker ? skillRow.demandShare : market.supplySample > 0 ? skillRow.supplyCount / market.supplySample : 0}
            status={isSeeker ? (skillRow.covered ? "covered" : "gap") : "neutral"}
            caption={
              isSeeker
                ? `${Math.round(skillRow.demandShare * 100)}%`
                : tr("{supply} of {sample}", { supply: skillRow.supplyCount, sample: market.supplySample })
            }
          />
        ))}
      </View>

      {/* The part that is worth acting on. Separated from the ranking above
          rather than colour-coded inside it: a heading that says what these
          are beats asking the reader to decode a palette. */}
      {isSeeker && market.gaps.length ? (
        <View style={{ gap: t.spacing.sm }}>
          <Text
            raw
            style={{
              color: t.color.ink,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
              fontFamily: t.font.family.uiBold,
            }}
          >
            {market.gaps.length === 1
              ? tr("1 in-demand skill is missing from your profile")
              : tr("{count} in-demand skills are missing from your profile", { count: market.gaps.length })}
          </Text>
          <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.xs }}>
            {market.gaps.map((gap) => (
              <Text
                key={gap.skill}
                raw
                onPress={() => openJobsFor(gap.skill)}
                style={{
                  color: t.color.ink,
                  backgroundColor: t.color.surface2,
                  borderRadius: t.radius.chip,
                  paddingVertical: 9,
                  paddingHorizontal: t.spacing.ms,
                  fontSize: t.font.size.meta,
                  overflow: "hidden",
                }}
              >
                {`${gap.skill}  ${Math.round(gap.demandShare * 100)}%`}
              </Text>
            ))}
          </View>
          {/* Its own breathing room: the chip row above has no bottom margin, so the
              section's 8px gap alone left the button touching the last chip. */}
          <View style={{ marginTop: t.spacing.sm }}>
            <Button label="Update my skills" icon="skills" variant="secondary" size="sm" onPress={openSkills} />
          </View>
        </View>
      ) : null}
    </SectionCard>
  );
}

/** "Your skills answer 62% of what employers are asking for." */
function SeekerReadout({ market }: { market: SkillMarket }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const pct = Math.round(market.coverage * 100);
  return (
    <View style={{ gap: t.spacing.sm }}>
      <View style={{ gap: 4 }}>
        <Text
          raw
          style={{
            color: t.color.ink,
            fontSize: t.font.size.display,
            lineHeight: t.font.line.display,
            fontFamily: t.font.family.display,
          }}
        >
          {`${pct}%`}
        </Text>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {tr("of what employers are asking for, your skills already answer.")}
        </Text>
      </View>
      <Meter value={market.coverage} />
      <Text raw style={{ color: t.color.subtle, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
        {tr("You have {covered} of the top {total} most-requested skills", {
          covered: market.coveredTop,
          total: market.top.length,
        })}
      </Text>
    </View>
  );
}

/** "SAP is on 3 of your roles and 4 of 300 candidates have it." */
function EmployerReadout({ data }: { data: SkillMarketResult }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const scarce = data.scarce[0];
  if (!scarce || !data.market.supplySample) {
    return (
      <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
        {tr("How much of the talent pool can answer what your open roles ask for.")}
      </Text>
    );
  }
  const availability = data.market.supplySample
    ? Math.round((scarce.supplyCount / data.market.supplySample) * 100)
    : 0;
  return (
    <View style={{ gap: t.spacing.sm }}>
      <View style={{ gap: 4 }}>
        <Text
          raw
          style={{
            color: t.color.subtle,
            fontSize: t.font.size.micro,
            lineHeight: t.font.line.micro,
            fontFamily: t.font.family.uiBold,
          }}
        >
          {tr("Hardest to fill")}
        </Text>
        <Text
          raw
          style={{
            color: t.color.ink,
            fontSize: t.font.size.lg,
            lineHeight: t.font.line.lg,
            fontFamily: t.font.family.uiBold,
          }}
        >
          {scarce.skill}
        </Text>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {tr(
            scarce.demandCount === 1
              ? "Required on 1 open role · {supply} of {sample} candidates have it ({percent}%)"
              : "Required on {count} open roles · {supply} of {sample} candidates have it ({percent}%)",
            {
              count: scarce.demandCount,
              supply: scarce.supplyCount,
              sample: data.market.supplySample,
              percent: availability,
            },
          )}
        </Text>
      </View>
      <Meter value={scarce.supplyCount / Math.max(1, data.market.supplySample)} tone="muted" />
      <Text raw style={{ color: t.color.subtle, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
        {tr("Relaxing this requirement, or treating it as nice-to-have, is the fastest way to widen the pipeline.")}
      </Text>
    </View>
  );
}
