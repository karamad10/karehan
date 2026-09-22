import { useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { Appear, SearchSelectModal } from "../ui";
import { useCvFolders } from "../employer/useTalentSearch";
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

  /**
   * Shortlisting a match.
   *
   * The ranked list was read-only — the one screen in the app that tells an
   * employer who to talk to first, with nothing to do about it. Saving puts the
   * candidate in a CV folder, which is the shortlist the folders screen, search
   * and the ATS already share.
   *
   * With no folder yet, one is created rather than refusing: "create a folder
   * first" is an instruction to go somewhere else and come back, and nobody
   * does.
   */
  const folders = useCvFolders();
  const [pickFor, setPickFor] = useState<MatchItem | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<
    { tone: "success" | "warning"; title: string; message: string } | null
  >(null);

  const saveTo = async (folderId: string, item: MatchItem, folderName: string) => {
    try {
      await folders.addCandidate(folderId, item.id);
      setSavedIds((prev) => new Set(prev).add(item.id));
      setNotice({ tone: "success", title: "Saved", message: `${item.title} → ${folderName}` });
    } catch (e) {
      setNotice({
        tone: "warning",
        title: "Couldn't save",
        message: e instanceof Error ? e.message : "Please try again.",
      });
    }
  };

  const save = async (item: MatchItem) => {
    setNotice(null);
    if (folders.folders.length === 0) {
      try {
        await saveTo(await folders.createFolder("Shortlist"), item, "Shortlist");
        return;
      } catch (e) {
        setNotice({
          tone: "warning",
          title: "Couldn't save",
          message: e instanceof Error ? e.message : "Please try again.",
        });
        return;
      }
    }
    if (folders.folders.length === 1) {
      await saveTo(folders.folders[0].id, item, folders.folders[0].name);
      return;
    }
    setPickFor(item);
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
          onSave={audience === "employer" ? save : undefined}
          savedIds={savedIds}
          notice={notice}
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

      {/* Only reached with more than one folder; one folder saves straight in.
          Mounted only while picking — it is a modal, and mounting it always
          costs every render of this tab a safe-area subscription it never uses. */}
      {pickFor ? (
      <SearchSelectModal
        visible
        onClose={() => setPickFor(null)}
        title="Save to CV folder"
        options={folders.folders.map((f) => ({ value: f.id, label: `${f.name} · ${f.count}` }))}
        onSelect={(folderId) => {
          const item = pickFor;
          const folder = folders.folders.find((f) => f.id === folderId);
          setPickFor(null);
          if (item && folder) void saveTo(folder.id, item, folder.name);
        }}
        searchPlaceholder="Search folders"
      />
      ) : null}
    </TabScreen>
  );
}
