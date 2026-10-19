import { View } from "react-native";
import { useRouter } from "expo-router";
import { Icon, Text } from "../ui";
import { AnimatedPressable, usePressScale } from "../ui/Motion";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import {
  COMMAND_GROUP_LABELS, type CommandAction, type CommandGroup,
} from "./commandCenterActions";
import { type CommandCenterState } from "./useCommandCenter";

const GROUP_ORDER: CommandGroup[] = ["hiring", "sourcing", "communication", "account"];

function Tile({
  action,
  params,
  editing,
  hidden,
  onToggle,
}: {
  action: CommandAction;
  params?: Record<string, string>;
  editing: boolean;
  hidden: boolean;
  onToggle: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const press = usePressScale();
  // While editing, a tap changes what the grid shows instead of navigating —
  // going somewhere and coming back to keep editing would make arranging a
  // dozen tiles a dozen round trips.
  const locked = editing && action.permanent;
  const onPress = () => {
    if (!editing) {
      router.push({ pathname: action.to, params } as never);
      return;
    }
    if (!locked) onToggle();
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={editing ? { selected: !hidden, disabled: locked } : undefined}
      accessibilityLabel={
        editing
          ? `${i18n.t(action.label)} — ${i18n.t(hidden ? "Hidden" : "Shown")}`
          : i18n.t(action.label)
      }
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        {
          // Three per row, with the row gap taken out of each tile.
          flexBasis: "31%",
          flexGrow: 1,
          alignItems: "center",
          gap: 6,
          paddingVertical: t.spacing.ms,
          paddingHorizontal: 4,
          borderRadius: t.radius.md,
          backgroundColor: t.color.surface,
          borderWidth: 1,
          borderColor: editing && !hidden ? t.color.primary : t.color.line,
          opacity: hidden ? 0.45 : 1,
        },
        press.style,
      ]}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: t.radius.sm,
          backgroundColor: t.color.primaryTint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={action.icon} size={t.icon.md} color={t.color.onPrimaryTint} />
      </View>
      <Text
        numberOfLines={2}
        style={{
          fontSize: t.font.size.micro,
          lineHeight: t.font.line.micro,
          color: t.color.ink,
          textAlign: "center",
        }}
      >
        {action.label}
      </Text>
      {editing ? (
        <Icon
          name={locked ? "lock" : hidden ? "eyeSlash" : "eye"}
          size={t.icon.xs}
          color={locked ? t.color.subtle : hidden ? t.color.subtle : t.color.primary}
        />
      ) : null}
    </AnimatedPressable>
  );
}

/**
 * The Command center grid: every action this account can reach, three per row.
 *
 * In edit mode it lists *everything* allowed, including what has been hidden,
 * because a hidden tile has to be reachable to be brought back. Outside edit
 * mode it shows only what the user kept.
 */
export function CommandCenterGrid({
  state,
  editing,
}: {
  state: CommandCenterState;
  editing: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const actions = editing ? state.all : state.visible;
  const row = i18n.isRTL ? "row-reverse" : "row";

  return (
    <View style={{ gap: t.spacing.md }}>
      {GROUP_ORDER.map((group) => {
        const inGroup = actions.filter((action) => action.group === group);
        if (inGroup.length === 0) return null;
        return (
          <View key={group} style={{ gap: t.spacing.sm }}>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              {COMMAND_GROUP_LABELS[group]}
            </Text>
            <View style={{ flexDirection: row, flexWrap: "wrap", gap: t.spacing.sm }}>
              {inGroup.map((action) => (
                <Tile
                  key={action.id}
                  action={action}
                  params={state.paramsFor(action)}
                  editing={editing}
                  hidden={state.hidden.has(action.id)}
                  onToggle={() => state.toggle(action.id)}
                />
              ))}
              {/* Keeps a trailing one- or two-tile row the same tile width as a
                  full row instead of stretching it across the whole width. */}
              {inGroup.length % 3 !== 0 ? <View style={{ flexBasis: "31%", flexGrow: 1 }} /> : null}
              {inGroup.length % 3 === 1 ? <View style={{ flexBasis: "31%", flexGrow: 1 }} /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
