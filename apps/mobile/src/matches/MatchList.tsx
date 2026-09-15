import { View } from "react-native";
import { Avatar, Card, EmptyState, ErrorState, SectionCard, SkeletonList, Text } from "../ui";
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

function TopMatch({ item, onPress }: { item: MatchItem; onPress: () => void }) {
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
    </Card>
  );
}

function MatchRow({ item, rank, onPress }: { item: MatchItem; rank: number; onPress: () => void }) {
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
}: {
  audience: MatchAudience;
  items: MatchItem[];
  summary: string | null;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onOpen: (item: MatchItem) => void;
}) {
  const t = useTheme();
  const [top, ...rest] = items;

  return (
    <SectionCard
      label={audience === "seeker" ? "Matched roles" : "Matched candidates"}
      icon="premium"
    >
      {isLoading ? <SkeletonList count={2} /> : null}
      {!isLoading && isError ? <ErrorState onRetry={onRetry} /> : null}

      {!isLoading && !isError && items.length === 0 ? (
        <EmptyState
          icon="premium"
          title="No matches yet"
          body={
            audience === "seeker"
              ? "Run a search above, or turn on weekly matches — roles that fit will land here."
              : "Run a search above, or turn on weekly matches — candidates who fit will land here."
          }
        />
      ) : null}

      {/* The AI's overall read on this batch, before the individual results. */}
      {summary ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {summary}
        </Text>
      ) : null}

      {top ? <TopMatch item={top} onPress={() => onOpen(top)} /> : null}

      {rest.length ? (
        <View style={{ gap: t.spacing.sm }}>
          {rest.map((item, i) => (
            <MatchRow key={item.id} item={item} rank={i + 2} onPress={() => onOpen(item)} />
          ))}
        </View>
      ) : null}
    </SectionCard>
  );
}
