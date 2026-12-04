import { useRouter } from "expo-router";
import { View } from "react-native";
import { Avatar, Button, Card, EmptyState, ErrorState, FormNotice, SectionCard, SkeletonList, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { ScoreMeter } from "./Meters";
import type { MatchItem } from "./useMatchDigest";
import type { MatchAudience } from "@talentsouq/shared";

/**
 * The ranked matches.
 *
 * Previously a flat list of identical rows with the score as small right-
 * aligned text, so the best match and the worst one looked the same until you
 * read both numbers. The top result now leads as its own card with the AI's
 * reasoning given room, and the rest follow as a compact ranked list — which is
 * how a ranking is supposed to read.
 */

function Reason({ text }: { text: string }) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <View
      style={{
        backgroundColor: t.color.surface2,
        borderRadius: t.radius.md,
        padding: t.spacing.sm,
        borderLeftWidth: isRTL ? 0 : 3,
        borderRightWidth: isRTL ? 3 : 0,
        borderLeftColor: t.color.primary,
        borderRightColor: t.color.primary,
      }}
    >
      <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
        {text}
      </Text>
    </View>
  );
}

/**
 * "Save for later" on a match.
 *
 * The ranked list was read-only: an employer could see their five best
 * candidates and then had nothing to do with them except open one and lose the
 * list. Saving to a CV folder is the shortlist the rest of the app already
 * understands — the folders screen, the ATS and search all read the same rows.
 */
function SaveAction({ item, onSave, saved }: { item: MatchItem; onSave: (item: MatchItem) => void; saved: boolean }) {
  return (
    <Button
      label={saved ? "Saved" : "Save"}
      icon={saved ? "check" : "folder"}
      size="sm"
      variant="secondary"
      disabled={saved}
      onPress={() => onSave(item)}
    />
  );
}

function TopMatch({
  item,
  onPress,
  onSave,
  saved,
}: {
  item: MatchItem;
  onPress: () => void;
  onSave?: (item: MatchItem) => void;
  saved?: boolean;
}) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const row = isRTL ? ("row-reverse" as const) : ("row" as const);
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.ms }}>
        <Avatar uri={item.imageUri ?? undefined} monogram={(item.title[0] ?? "•").toUpperCase()} size={48} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text
            raw
            style={{
              color: t.color.subtle,
              fontSize: t.font.size.micro,
              lineHeight: t.font.line.micro,
              fontFamily: t.font.family.uiBold,
            }}
          >
            {tr("Best fit")}
          </Text>
          <Text
            raw
            numberOfLines={2}
            style={{
              color: t.color.ink,
              fontSize: t.font.size.title,
              lineHeight: t.font.line.title,
              fontFamily: t.font.family.uiBold,
            }}
          >
            {item.title}
          </Text>
          {item.sub ? (
            <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
              {item.sub}
            </Text>
          ) : null}
        </View>
        <ScoreMeter score={item.score} />
      </View>
      {item.reason ? <Reason text={item.reason} /> : null}
      {onSave ? (
        <View style={{ flexDirection: row, gap: t.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <SaveAction item={item} onSave={onSave} saved={!!saved} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

function MatchRow({
  item,
  rank,
  onPress,
  onSave,
  saved,
}: {
  item: MatchItem;
  rank: number;
  onPress: () => void;
  onSave?: (item: MatchItem) => void;
  saved?: boolean;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  const row = isRTL ? ("row-reverse" as const) : ("row" as const);
  return (
    <Card inset onPress={onPress}>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm }}>
        <Text
          raw
          style={{
            width: 20,
            color: t.color.subtle,
            fontSize: t.font.size.meta,
            fontFamily: t.font.family.uiBold,
            textAlign: isRTL ? "right" : "left",
          }}
        >
          {rank}
        </Text>
        <Avatar uri={item.imageUri ?? undefined} monogram={(item.title[0] ?? "•").toUpperCase()} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            raw
            numberOfLines={1}
            style={{ color: t.color.ink, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}
          >
            {item.title}
          </Text>
          {item.sub || item.reason ? (
            <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
              {item.reason || item.sub}
            </Text>
          ) : null}
        </View>
        <ScoreMeter score={item.score} />
        {onSave ? <SaveAction item={item} onSave={onSave} saved={!!saved} /> : null}
      </View>
    </Card>
  );
}

export function MatchList({
  audience,
  items,
  summary,
  isLoading,
  isError,
  onRetry,
  onOpen,
  onSave,
  savedIds,
  notice,
}: {
  audience: MatchAudience;
  items: MatchItem[];
  summary: string | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onOpen: (item: MatchItem) => void;
  /** Employer only: shortlist this candidate into a CV folder. */
  onSave?: (item: MatchItem) => void;
  savedIds?: Set<string>;
  /** Inline result of the last save, instead of a modal over the list. */
  notice?: { tone: "success" | "warning"; title: string; message: string } | null;
}) {
  const t = useTheme();
  const router = useRouter();
  const [top, ...rest] = items;

  return (
    <SectionCard
      label={audience === "seeker" ? "Matched roles" : "Matched candidates"}
      icon="premium"
    >
      {isLoading ? <SkeletonList count={2} /> : null}
      {!isLoading && isError ? <ErrorState onRetry={onRetry} /> : null}

      {!isLoading && !isError && items.length === 0 ? (
        // Its own button: "Run a search above" pointed at a search box that
        // isn't there (the TalentAI card above shows a set-up button until the
        // companion is configured).
        <EmptyState
          icon="premium"
          title="No matches yet"
          body={
            audience === "seeker"
              ? "Matching roles will appear here. Search now, or turn on weekly matches in the TalentAI card."
              : "Matching candidates will appear here. Search now, or turn on weekly matches in the TalentAI card."
          }
          action={
            <Button
              label={audience === "seeker" ? "Browse jobs" : "Search candidates"}
              icon="search"
              variant="secondary"
              onPress={() => router.push(audience === "seeker" ? "/(seeker)/jobs" : "/(employer)/find-candidates")}
            />
          }
        />
      ) : null}

      {/* The AI's overall read on this batch, before the individual results. */}
      {summary ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {summary}
        </Text>
      ) : null}

      {notice ? <FormNotice tone={notice.tone} title={notice.title} message={notice.message} /> : null}

      {top ? (
        <TopMatch item={top} onPress={() => onOpen(top)} onSave={onSave} saved={savedIds?.has(top.id)} />
      ) : null}

      {rest.length ? (
        <View style={{ gap: t.spacing.sm }}>
          {rest.map((item, i) => (
            <MatchRow
              key={item.id}
              item={item}
              rank={i + 2}
              onPress={() => onOpen(item)}
              onSave={onSave}
              saved={savedIds?.has(item.id)}
            />
          ))}
        </View>
      ) : null}
    </SectionCard>
  );
}
