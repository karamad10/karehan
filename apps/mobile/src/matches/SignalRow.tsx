import { useRouter } from "expo-router";
import { StatTile, StatTileRow } from "../ui";
import { useI18n } from "../i18n/useI18n";
import { useSeekerProfile } from "../profile/useSeekerProfile";
import { useMyApplications } from "../applications/useMyApplications";
import { useAtsFunnel } from "../employer/useAtsFunnel";
import type { MatchItem } from "./useMatchDigest";
import type { MatchAudience } from "@talentsouq/shared";

/**
 * Four numbers about how the search is going.
 *
 * Every one is derived from data the app already holds — no new endpoint, and
 * nothing invented to fill a tile. A dashboard whose numbers are decorative is
 * worse than no dashboard, because the reader cannot tell which figures on the
 * screen they are allowed to trust.
 */

/** "3 days ago", for the age of the current digest. */
function agoLabel(iso: string | null, t: (key: string, vars?: Record<string, number>) => string): string {
  if (!iso) return "—";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return "—";
  if (days === 0) return t("Today");
  return t("{n}d", { n: days });
}

export function SignalRow({
  audience,
  items,
  digestAt,
}: {
  audience: MatchAudience;
  items: MatchItem[];
  digestAt: string | null;
}) {
  return audience === "seeker" ? (
    <SeekerSignals items={items} digestAt={digestAt} />
  ) : (
    <EmployerSignals items={items} digestAt={digestAt} />
  );
}

function SeekerSignals({ items, digestAt }: { items: MatchItem[]; digestAt: string | null }) {
  const router = useRouter();
  const i18n = useI18n();
  const { completeness } = useSeekerProfile();
  const applications = useMyApplications();

  const apps = applications.data ?? [];
  // "Heard back" is any application that has moved off the initial state — the
  // employer has done something with it. That is the number a job seeker
  // actually wants: not how many they sent, but how many landed.
  const heardBack = apps.filter((a: { status: string }) => a.status !== "submitted").length;
  const strong = items.filter((i) => i.score >= 0.5).length;

  return (
    <StatTileRow>
      <StatTile
        value={strong}
        label="Strong matches"
        icon="premium"
        tone="primary"
        labelLines={1}
      />
      <StatTile value={agoLabel(digestAt, i18n.t)} label="Last search" icon="clock" labelLines={1} />
      <StatTile
        value={`${completeness}%`}
        label="Profile strength"
        icon="person"
        tone={completeness >= 80 ? "success" : "ink"}
        labelLines={1}
        onPress={() => router.push("/(seeker)/profile")}
      />
      <StatTile
        value={apps.length ? `${heardBack}/${apps.length}` : "0"}
        label="Heard back"
        icon="send"
        labelLines={1}
        onPress={() => router.push("/(seeker)/applications")}
      />
    </StatTileRow>
  );
}

function EmployerSignals({ items, digestAt }: { items: MatchItem[]; digestAt: string | null }) {
  const i18n = useI18n();
  const router = useRouter();
  const { funnel, total } = useAtsFunnel();
  const strong = items.filter((i) => i.score >= 0.5).length;

  return (
    <StatTileRow>
      <StatTile value={strong} label="Strong matches" icon="premium" tone="primary" labelLines={1} />
      <StatTile value={agoLabel(digestAt, i18n.t)} label="Last search" icon="clock" labelLines={1} />
      <StatTile
        value={total}
        label="In pipeline"
        icon="people"
        labelLines={1}
        onPress={() => router.push("/(employer)/ats")}
      />
      <StatTile
        value={funnel.interview ?? 0}
        label="At interview"
        icon="calendar"
        tone="success"
        labelLines={1}
        onPress={() => router.push("/(employer)/interviews")}
      />
    </StatTileRow>
  );
}
