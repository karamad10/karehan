import { useMemo } from "react";
import { useRouter } from "expo-router";
import { Appear } from "../ui";
import { TabScreen } from "../ui/TabScreen";
import { ProfileHelpers } from "../profile/ProfileHelpers";
import { CompanionHero } from "./CompanionHero";
import { MatchList } from "./MatchList";
import { SignalRow } from "./SignalRow";
import { SkillMarketCard } from "./SkillMarketCard";
import { useMatchDigest, type MatchItem } from "./useMatchDigest";
import type { MatchAudience } from "@talentsouq/shared";

/**
 * The TalentAi tab.
 *
 * It used to be three stacked cards — a setup box, a bare list of percentages,
 * and a static tips list — all wearing the same white card at the same weight,
 * so nothing on it looked like it knew anything. It answered one question ("who
 * did the matcher pick?") and stopped.
 *
 * The order now follows what someone actually wants from it:
 *
 *   1. The companion   — what it is looking for, and the control to run it.
 *   2. The signals     — four numbers that say how the search is going.
 *   3. The matches     — the ranked results, best one given real estate.
 *   4. The market      — supply and demand for skills, which is the part that
 *                        says *why* the results look the way they do and what
 *                        to change. This is the new capability; everything
 *                        above it is the old screen done properly.
 *   5. Profile helpers — CV and bio drafting (seekers only).
 */
export function MatchesScreen({ audience }: { audience: MatchAudience }) {
  const router = useRouter();
  const { data, isLoading, isError, isRefetching, refetch } = useMatchDigest(audience);
  const base = audience === "seeker" ? "/(seeker)" : "/(employer)";

  const items = useMemo(() => data?.items ?? [], [data]);
  const bestScore = items.length ? Math.max(...items.map((i) => i.score)) : null;

  const open = (item: MatchItem) => {
    if (audience === "seeker") router.push({ pathname: "/(seeker)/job-detail", params: { id: item.id } });
    else router.push({ pathname: "/(employer)/user", params: { id: item.id } });
  };

  return (
    <TabScreen
      title="TalentAi"
      eyebrow="Your AI companion"
      notifTo={`${base}/notifications`}
      messagesTo={`${base}/messages`}
      refreshing={isRefetching}
      onRefresh={refetch}
    >
      <Appear index={0}>
        <CompanionHero audience={audience} matchCount={items.length} bestScore={bestScore} />
      </Appear>

      <Appear index={1}>
        <SignalRow audience={audience} items={items} digestAt={data?.createdAt ?? null} />
      </Appear>

      <Appear index={2}>
        <MatchList
          audience={audience}
          items={items}
          summary={data?.summary ?? null}
          isLoading={isLoading}
          isError={isError}
          onRetry={refetch}
          onOpen={open}
        />
      </Appear>

      <Appear index={3}>
        <SkillMarketCard audience={audience} />
      </Appear>

      {audience === "seeker" ? (
        <Appear index={4}>
          <ProfileHelpers />
        </Appear>
      ) : null}
    </TabScreen>
  );
}
