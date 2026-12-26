import { useState } from "react";
import { Modal, Platform, Pressable, View } from "react-native";
import NativeDateTimePicker from "@expo/ui/community/datetime-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { formatDate } from "../lib/formatDate";
import { Text } from "./Text";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { ChoiceRow } from "./ChoiceRow";

const CURRENT_YEAR = new Date().getFullYear();

type MonthProps = { mode: "month"; label: string; value: string; onChange: (value: string) => void };
type DateProps = { mode: "date"; label: string; value: string; onChange: (value: string) => void };
type YearProps = { mode: "year"; label: string; value: number | null; onChange: (value: number | null) => void };
type Props = (MonthProps | DateProps | YearProps) & {
  error?: string;
  minYear?: number;
  maxYear?: number;
  minimumDate?: Date;
  maximumDate?: Date;
  optional?: boolean;
  placeholder?: string;
};

function valueAsDate(props: Props, fallback: Date): Date {
  if (props.mode === "year" && props.value) return new Date(props.value, 0, 1, 12);
  if (props.mode === "month" && props.value) return new Date(`${props.value}-01T12:00:00`);
  if (props.mode === "date" && props.value) return new Date(`${props.value}T12:00:00`);
  return fallback;
}

/** Native Expo calendar used for full dates, month/year, and year-only values. */
// The sheet's tap areas (backdrop closes, panel swallows taps) must not be
// accessibility elements: a Pressable is one by default, and it folded the
// title, the picker and Done into a single unreachable VoiceOver element.
export function DateField(props: Props) {
  const { label, error, minYear = 1950, maxYear = CURRENT_YEAR, optional, placeholder } = props;
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { isRTL, language, t: tr } = useI18n();
  const earliest = props.minimumDate ?? new Date(minYear, 0, 1, 12);
  const latest = props.maximumDate ?? new Date(maxYear, 11, 31, 12);
  const fallback = latest < new Date() ? latest : new Date();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => valueAsDate(props, fallback));

  const hasValue = props.mode === "year" ? props.value != null : !!props.value;
  const display = (() => {
    if (!hasValue) return placeholder ?? tr(props.mode === "year" ? "Select year" : props.mode === "month" ? "Select month & year" : "Select date");
    if (props.mode === "year") return String(props.value);
    const date = valueAsDate(props, fallback);
    return formatDate(date, language, props.mode === "month" ? { month: "long", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" });
  })();

  const commit = (selected: Date) => {
    if (props.mode === "year") props.onChange(selected.getFullYear());
    else if (props.mode === "month") props.onChange(`${selected.getFullYear()}-${String(selected.getMonth() + 1).padStart(2, "0")}`);
    else props.onChange(`${selected.getFullYear()}-${String(selected.getMonth() + 1).padStart(2, "0")}-${String(selected.getDate()).padStart(2, "0")}`);
  };
  const clear = () => props.mode === "year" ? props.onChange(null) : props.onChange("");
  const openPicker = () => {
    setDraft(valueAsDate(props, fallback));
    setOpen(true);
  };

  const picker = (
    <NativeDateTimePicker
      value={draft}
      mode="date"
      minimumDate={earliest}
      maximumDate={latest}
      presentation={Platform.OS === "android" ? "dialog" : "inline"}
      accentColor={t.color.primary}
      onValueChange={(_event, selected) => {
        setDraft(selected);
        if (Platform.OS === "android") {
          commit(selected);
          setOpen(false);
        }
      }}
      onDismiss={() => setOpen(false)}
    />
  );

  const iosSheet = Platform.OS === "ios" ? (
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
      <Pressable testID="date-sheet-backdrop" accessible={false} onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
        <Pressable testID="date-sheet" accessible={false} onPress={(event) => event.stopPropagation()} style={{ backgroundColor: t.color.paper, borderTopLeftRadius: t.radius.lg, borderTopRightRadius: t.radius.lg, padding: t.spacing.md, paddingBottom: t.spacing.md + insets.bottom, gap: t.spacing.md }}>
          <Text raw style={{ color: t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>{tr(label)}</Text>
          {picker}
          <Button label="Done" onPress={() => { commit(draft); setOpen(false); }} />
        </Pressable>
      </Pressable>
    </Modal>
  ) : null;
  // Refresh: a summary row (see ChoiceRow) that opens the same picker.
  if (t.design === "refresh") {
    return (
      <>
        <ChoiceRow label={label} value={hasValue ? display : null} placeholder={display} onPress={openPicker} onClear={optional ? clear : undefined} error={error} />
        {open && Platform.OS === "android" ? picker : null}
        {iosSheet}
      </>
    );
  }

  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>{tr(label)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr(label)}
        onPress={openPicker}
        style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", borderWidth: t.field.width, borderColor: error ? t.color.danger : t.field.border, borderRadius: t.radius.md, backgroundColor: t.field.bg, paddingHorizontal: t.spacing.md, minHeight: 48 }}
      >
        <Text raw numberOfLines={1} style={{ flex: 1, color: hasValue ? t.color.ink : t.color.subtle, fontSize: t.font.size.body, textAlign: isRTL ? "right" : "left" }}>{display}</Text>
        {optional && hasValue ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Clear")} hitSlop={8} onPress={(event) => { event.stopPropagation(); clear(); }}>
            <Icon name="close" size={t.icon.sm} color={t.color.muted} />
          </Pressable>
        ) : null}
      </Pressable>
      {error ? <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>{tr(error)}</Text> : null}

      {open && Platform.OS === "android" ? picker : null}
      {Platform.OS === "ios" ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <Pressable testID="date-sheet-backdrop" accessible={false} onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
            <Pressable testID="date-sheet" accessible={false} onPress={(event) => event.stopPropagation()} style={{ backgroundColor: t.color.paper, borderTopLeftRadius: t.radius.lg, borderTopRightRadius: t.radius.lg, padding: t.spacing.md, paddingBottom: t.spacing.md + insets.bottom, gap: t.spacing.md }}>
              <Text raw style={{ color: t.color.ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>{tr(label)}</Text>
              {picker}
              <Button label="Done" onPress={() => { commit(draft); setOpen(false); }} />
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}
