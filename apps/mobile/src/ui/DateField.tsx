import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { Button } from "./Button";

const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_AR = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

const thisYear = new Date().getFullYear();

type MonthProps = {
  mode: "month";
  label: string;
  value: string; // "YYYY-MM" or ""
  onChange: (v: string) => void;
};
type YearProps = {
  mode: "year";
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
};
type Props = (MonthProps | YearProps) & {
  error?: string;
  minYear?: number;
  maxYear?: number;
  optional?: boolean; // allow a "Clear" action
  placeholder?: string;
};

// Replaces free-typed dates (audit #4). No day granularity — a month + year
// picker for work experience, or a single year for education. Stores ISO
// ("YYYY-MM" or a numeric year); displays localized month names.
export function DateField(props: Props) {
  const { label, error, minYear = 1950, maxYear = thisYear, optional, placeholder } = props;
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { language, isRTL, t: tr } = useI18n();
  const months = language === "ar" ? MONTHS_AR : MONTHS_EN;
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i);

  const [open, setOpen] = useState(false);

  // Draft state while the modal is open.
  const initialYear = props.mode === "month"
    ? (props.value ? Number(props.value.slice(0, 4)) : null)
    : props.value;
  const initialMonth = props.mode === "month" && props.value ? Number(props.value.slice(5, 7)) : null;
  const [draftYear, setDraftYear] = useState<number | null>(initialYear);
  const [draftMonth, setDraftMonth] = useState<number | null>(initialMonth);

  const display = (() => {
    if (props.mode === "month") {
      if (!props.value) return placeholder ?? tr("Select month & year");
      const y = props.value.slice(0, 4);
      const m = Number(props.value.slice(5, 7));
      return `${months[m - 1]} ${y}`;
    }
    return props.value ? String(props.value) : (placeholder ?? tr("Select year"));
  })();

  const openPicker = () => {
    setDraftYear(initialYear);
    setDraftMonth(initialMonth);
    setOpen(true);
  };

  const commit = () => {
    if (props.mode === "month") {
      if (draftYear && draftMonth) {
        props.onChange(`${draftYear}-${String(draftMonth).padStart(2, "0")}`);
      }
    } else if (draftYear) {
      props.onChange(draftYear);
    }
    setOpen(false);
  };

  const clear = () => {
    if (props.mode === "month") props.onChange("");
    else props.onChange(null);
    setOpen(false);
  };

  const canConfirm = props.mode === "month" ? !!(draftYear && draftMonth) : !!draftYear;

  const column = (
    items: { key: number; label: string }[],
    selected: number | null,
    onSelect: (v: number) => void,
  ) => (
    <ScrollView style={{ flex: 1, maxHeight: 260 }} showsVerticalScrollIndicator={false}>
      {items.map((it) => {
        const active = selected === it.key;
        return (
          <Pressable
            key={it.key}
            onPress={() => onSelect(it.key)}
            style={{
              minHeight: 44,
              justifyContent: "center",
              paddingVertical: t.spacing.ms,
              paddingHorizontal: t.spacing.ms,
              borderRadius: t.radius.sm,
              backgroundColor: active ? t.color.primary : "transparent",
            }}
          >
            <Text
              raw
              style={{
                textAlign: "center",
                color: active ? t.color.onPrimary : t.color.ink,
                fontSize: t.font.size.body,
                lineHeight: t.font.line.body,
                fontFamily: active ? t.font.family.uiBold : t.font.family.ui,
              }}
            >
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
        {tr(label)}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={openPicker}
        style={{
          borderWidth: 1.5,
          borderColor: error ? t.color.danger : t.color.fieldBorder,
          borderRadius: t.radius.md,
          backgroundColor: t.color.surface2,
          paddingVertical: t.spacing.ms,
          paddingHorizontal: t.spacing.md,
          minHeight: 48,
          justifyContent: "center",
        }}
      >
        <Text
          raw
          style={{
            color: props.value ? t.color.ink : t.color.subtle,
            fontSize: t.font.size.body,
            lineHeight: t.font.line.body,
            textAlign: isRTL ? "right" : "left",
          }}
        >
          {display}
        </Text>
      </Pressable>
      {error ? (
        <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {error}
        </Text>
      ) : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: t.color.paper,
              borderTopLeftRadius: t.radius.lg,
              borderTopRightRadius: t.radius.lg,
              padding: t.spacing.md,
              // The sheet is pinned to the bottom of the window, so without the
              // inset the confirm row sits under the Android gesture bar / iOS
              // home indicator and cannot be tapped.
              paddingBottom: t.spacing.md + insets.bottom,
              gap: t.spacing.sm,
            }}
          >
            <Text style={{ fontFamily: t.font.family.uiBold, fontSize: t.font.size.title }}>{label}</Text>
            <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
              {props.mode === "month"
                ? column(months.map((m, i) => ({ key: i + 1, label: m })), draftMonth, setDraftMonth)
                : null}
              {column(years.map((y) => ({ key: y, label: String(y) })), draftYear, setDraftYear)}
            </View>
            {/* Confirm always sits on its own full-width row. It used to share a
                row with Clear only when `optional`, so "Done" changed size and
                position between fields — the same button in three shapes. */}
            <View style={{ gap: t.spacing.xs }}>
              <Button label="Done" disabled={!canConfirm} onPress={commit} />
              {optional ? <Button label="Clear" variant="ghost" onPress={clear} /> : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
