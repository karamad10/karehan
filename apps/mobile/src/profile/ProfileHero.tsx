import { type ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Avatar, Display, Text, Icon } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { roleTint } from "../theme/tokens";

const AVATAR = 96;
/** Paper ring around the avatar where it punches out of the cover band. */
const RING = 4;
const COVER = 92;

/**
 * The profile identity header — cover band, overlapping avatar, details on paper.
 *
 * The previous version was the same solid brand-filled HeroPanel the home
 * screen uses, so profile and home opened to an identical teal block and the
 * profile had no identity of its own. It also meant every word of a person's
 * name, headline and location was set on a saturated field: legible, but at
 * `onPrimary`-on-`primary` for the whole block, with the secondary rows dimmed
 * to opacity 0.86 on top of that.
 *
 * Here the brand is a band, not a bed. The avatar breaks the band's lower edge
 * so the header reads as one object, and every piece of text below it sits on
 * paper at full `ink`/`muted` contrast.
 *
 * Props are unchanged — the public profile, the seeker profile and the employer
 * profile all render this and none of them needed an edit.
 */
export function ProfileHero({
  name,
  avatarUrl,
  roleLabel,
  subtitle,
  location,
  followers,
  following,
  onFollowers,
  onFollowing,
  onEditAvatar,
  avatarBusy,
  monogram,
  onName,
  logo,
  bio,
  onEditBio,
  children,
}: {
  name: string;
  /** Refresh: the About text, set under the name as a bio. */
  bio?: string | null;
  /** Own profile: an Edit link beside the bio (or an Add prompt when empty). */
  onEditBio?: () => void;
  /** The avatar is a company logo: shown whole, not cropped. */
  logo?: boolean;
  /** Initial for the avatar when it differs from `name` (a placeholder name). */
  monogram?: string;
  /** Makes the name a prompt ("Add your name") that opens the editor. */
  onName?: () => void;
  avatarUrl?: string | null;
  roleLabel: string;
  subtitle?: string | null;
  location?: string | null;
  followers: number;
  following: number;
  onFollowers?: () => void;
  onFollowing?: () => void;
  /** When set (own profile) the avatar becomes tappable to edit. */
  onEditAvatar?: () => void;
  avatarBusy?: boolean;
  children?: ReactNode;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const row = isRTL ? "row-reverse" : "row";
  const align = isRTL ? "flex-end" : "flex-start";
  if (t.design === "refresh") {
    return (
      <EditorialHero
        {...{ name, avatarUrl, roleLabel, subtitle, location, followers, following, onFollowers, onFollowing, onEditAvatar, avatarBusy, monogram, onName, logo, bio, onEditBio, children }}
      />
    );
  }
  // Role identity lives in the tint (see RoleBadge). Every caller passes an
  // already-translated label, so matching against the translated constants is
  // language-safe; an unrecognised label just falls through to the seeker tint,
  // which is cosmetic only.
  const tint =
    roleLabel === tr("Admin")
      ? { bg: t.color.slateTint, fg: t.color.slate }
      : roleTint[t.mode][roleLabel === tr("Employer") ? "employer" : "seeker"];

  return (
    <View
      style={{
        backgroundColor: t.color.surface,
        borderColor: t.color.line,
        borderWidth: 1,
        borderRadius: t.radius.lg,
        overflow: "hidden",
      }}
    >
      {/* Cover. Two soft discs derived from onPrimary give the band some depth
          without an image or a gradient package. */}
      <View style={{ height: COVER, backgroundColor: t.color.primary }}>
        <View
          style={{
            position: "absolute",
            top: -70,
            right: isRTL ? undefined : -40,
            left: isRTL ? -40 : undefined,
            width: 190,
            height: 190,
            borderRadius: 95,
            backgroundColor: t.color.onPrimary,
            opacity: 0.08,
          }}
        />
        <View
          style={{
            position: "absolute",
            bottom: -60,
            right: isRTL ? undefined : 70,
            left: isRTL ? 70 : undefined,
            width: 130,
            height: 130,
            borderRadius: 65,
            backgroundColor: t.color.onPrimary,
            opacity: 0.06,
          }}
        />
      </View>

      <View style={{ paddingHorizontal: t.spacing.md, paddingBottom: t.spacing.md, gap: t.spacing.sm }}>
        <View
          style={{
            flexDirection: row,
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: t.spacing.sm,
            marginTop: -(AVATAR + RING * 2) / 2,
          }}
        >
          <Pressable
            accessibilityRole={onEditAvatar ? "button" : undefined}
            accessibilityLabel={onEditAvatar ? tr("Edit photo") : undefined}
            disabled={!onEditAvatar}
            onPress={onEditAvatar}
            style={({ pressed }) => ({
              padding: RING,
              borderRadius: t.radius.lg + RING,
              backgroundColor: t.color.surface,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Avatar uri={avatarUrl} monogram={((monogram ?? name)[0] ?? "?").toUpperCase()} size={AVATAR} logo={logo} />
            {onEditAvatar ? (
              <View
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: isRTL ? undefined : 0,
                  left: isRTL ? 0 : undefined,
                  width: 32,
                  height: 32,
                  borderRadius: t.radius.pill,
                  backgroundColor: t.color.primary,
                  borderWidth: 2,
                  borderColor: t.color.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {avatarBusy ? (
                  <ActivityIndicator size="small" color={t.color.onPrimary} />
                ) : (
                  <Icon name="edit" size={t.icon.xs} color={t.color.onPrimary} />
                )}
              </View>
            ) : null}
          </Pressable>

          {/* Role sits beside the avatar rather than under the name, which is
              the one strip of space the overlap leaves empty. */}
          <View
            style={{
              backgroundColor: tint.bg,
              borderRadius: t.radius.xs,
              paddingVertical: t.spacing.xs,
              paddingHorizontal: t.spacing.ms,
              marginBottom: t.spacing.xs,
            }}
          >
            <Text
              raw
              numberOfLines={1}
              style={{
                color: tint.fg,
                fontSize: t.font.size.micro,
                lineHeight: t.font.line.micro,
                fontFamily: t.font.family.uiBold,
              }}
            >
              {roleLabel}
            </Text>
          </View>
        </View>

        <View style={{ gap: t.spacing.xs, alignItems: align }}>
          <Display
            raw
            numberOfLines={2}
            onPress={onName}
            accessibilityRole={onName ? "button" : undefined}
            style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, color: onName ? t.color.primary : t.color.ink }}
          >
            {name}
          </Display>
          {subtitle ? (
            <Text
              raw
              numberOfLines={1}
              style={{ color: t.color.muted, fontSize: t.font.size.body, lineHeight: t.font.line.body }}
            >
              {subtitle}
            </Text>
          ) : null}
          {location ? (
            <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.xs }}>
              <Icon name="location" size={t.icon.xs} color={t.color.muted} />
              <Text
                raw
                numberOfLines={1}
                style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
              >
                {location}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{ height: 1, backgroundColor: t.color.line, marginTop: t.spacing.xs }} />

        <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.lg }}>
          <ProfileStat value={followers} label="Followers" onPress={onFollowers} />
          <ProfileStat value={following} label="Following" onPress={onFollowing} />
          {children ? <View style={{ flex: 1, alignItems: isRTL ? "flex-start" : "flex-end" }}>{children}</View> : null}
        </View>
      </View>
    </View>
  );
}

/** One count in the hero's stat row. Reads as "128 Followers", inline. */
function ProfileStat({ value, label, onPress, compact }: { value: number; label: string; onPress?: () => void; compact?: boolean }) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const body = (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "baseline", gap: t.spacing.xs }}>
      <Text
        raw
        style={{
          fontFamily: t.font.family.uiBold,
          fontSize: compact ? t.font.size.body : t.font.size.title,
          lineHeight: compact ? t.font.line.meta : t.font.line.title,
          color: t.color.ink,
        }}
      >
        {String(value)}
      </Text>
      <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
        {tr(label)}
      </Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tr(label)}: ${value}`}
      onPress={onPress}
      hitSlop={compact ? { top: 6, bottom: 6, left: 8, right: 8 } : undefined}
      style={({ pressed }) => ({ minHeight: compact ? 32 : 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
    >
      {body}
    </Pressable>
  );
}

/**
 * The Refresh identity header (design experiment): no cover band and no card.
 * The person or company sits on the page like the top of a document: the
 * picture, a small role label, the name in the display face, one line on what
 * they do and where, and the network counts as a quiet line under a hairline.
 */
function EditorialHero({
  name, avatarUrl, roleLabel, subtitle, location, followers, following,
  onFollowers, onFollowing, onEditAvatar, avatarBusy, monogram, onName, logo, bio, onEditBio, children,
}: {
  bio?: string | null;
  onEditBio?: () => void;
  name: string;
  avatarUrl?: string | null;
  roleLabel: string;
  subtitle?: string | null;
  location?: string | null;
  followers: number;
  following: number;
  onFollowers?: () => void;
  onFollowing?: () => void;
  onEditAvatar?: () => void;
  avatarBusy?: boolean;
  monogram?: string;
  onName?: () => void;
  logo?: boolean;
  children?: ReactNode;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const row = isRTL ? "row-reverse" : "row";
  const align = isRTL ? "flex-end" : "flex-start";
  const textAlign = isRTL ? "right" : "left";

  return (
    <View style={{ gap: t.spacing.md, paddingTop: t.spacing.xs }}>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.md }}>
        <Pressable
          accessibilityRole={onEditAvatar ? "button" : undefined}
          accessibilityLabel={onEditAvatar ? tr("Edit photo") : undefined}
          disabled={!onEditAvatar}
          onPress={onEditAvatar}
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
        >
          <Avatar uri={avatarUrl} monogram={((monogram ?? name)[0] ?? "?").toUpperCase()} size={76} logo={logo} solid />
          {onEditAvatar ? (
            <View
              style={{
                position: "absolute",
                bottom: -4,
                right: isRTL ? undefined : -4,
                left: isRTL ? -4 : undefined,
                width: 28,
                height: 28,
                borderRadius: t.radius.pill,
                backgroundColor: t.color.surface,
                borderWidth: 1,
                borderColor: t.color.line,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {avatarBusy ? <ActivityIndicator size="small" color={t.color.primary} /> : <Icon name="camera" size={t.icon.xs} color={t.color.ink} />}
            </View>
          ) : null}
        </Pressable>

        <View style={{ flex: 1, minWidth: 0, gap: 2, alignItems: align }}>
          <Display
            raw
            numberOfLines={2}
            onPress={onName}
            accessibilityRole={onName ? "button" : undefined}
            style={{
              fontSize: 26,
              lineHeight: 31,
              letterSpacing: -0.6,
              color: onName ? t.color.accentDeep : t.color.ink,
              textAlign,
            }}
          >
            {name}
          </Display>
          <Text
            raw
            style={{ color: t.color.accentDeep, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, fontFamily: t.font.family.uiMedium }}
          >
            {roleLabel}
          </Text>
        </View>
      </View>

      {/* One strip under the picture, ruled above and below: where they are,
          then the network counts. Keeps the name row uncluttered. */}
      <View
        style={{
          flexDirection: row,
          alignItems: "center",
          flexWrap: "wrap",
          columnGap: t.spacing.md,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: t.color.line,
          paddingVertical: 2,
        }}
      >
        {location ? (
          <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.xs, minHeight: 32 }}>
            <Icon name="location" size={t.icon.xs} color={t.color.muted} />
            <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>{location}</Text>
          </View>
        ) : null}
        <ProfileStat value={followers} label="Followers" onPress={onFollowers} compact />
        <ProfileStat value={following} label="Following" onPress={onFollowing} compact />
      </View>

      {subtitle ? (
        <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, lineHeight: t.font.line.body, textAlign, alignSelf: "stretch" }}>
          {subtitle}
        </Text>
      ) : null}

      <Bio text={bio} onEdit={onEditBio} />

      {/* Actions (follow, message) on someone else's profile. */}
      {children ? <View style={{ alignItems: isRTL ? "flex-end" : "flex-start" }}>{children}</View> : null}
    </View>
  );
}

/**
 * The About text as a bio under the name (Refresh): part of who this is, not
 * a separate block. Four lines, then "Read more"; an Edit link on your own
 * profile, and an Add prompt when there is nothing yet.
 */
function Bio({ text, onEdit }: { text?: string | null; onEdit?: () => void }) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const has = !!text?.trim();
  if (!has && !onEdit) return null;
  const link = { color: t.color.primary, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, fontFamily: t.font.family.uiMedium } as const;
  if (!has) {
    return (
      <Text style={{ ...link, alignSelf: isRTL ? "flex-end" : "flex-start" }} onPress={onEdit}>
        + Add a short bio
      </Text>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      <Text
        raw
        numberOfLines={open ? undefined : 4}
        onTextLayout={(e) => { if (!open && e.nativeEvent.lines.length >= 4) setLong(true); }}
        style={{ color: t.color.ink, fontSize: t.font.size.body, lineHeight: 23, textAlign: isRTL ? "right" : "left" }}
      >
        {text}
      </Text>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.md }}>
        {long ? <Text style={link} onPress={() => setOpen((v) => !v)}>{open ? tr("Show less") : tr("Read more")}</Text> : null}
        {onEdit ? <Text style={link} onPress={onEdit}>Edit bio</Text> : null}
      </View>
    </View>
  );
}
