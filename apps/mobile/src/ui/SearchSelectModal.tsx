import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Button } from "./Button";
import { Text } from "./Text";
import { Icon } from "./Icon";
import { ChoiceRow } from "./ChoiceRow";

export type SearchSelectOption = { value: string; label: string };

/**
 * A searchable, scrollable option list in a bottom sheet — for option sets too
 * long for a chip grid (industries, skills, jobs to invite to). Single- or
 * multi-select via `selected`/`onToggle` vs `onSelect`.
 */
export function SearchSelectModal({
  visible,
  onClose,
  title,
  options,
  selected,
  onToggle,
  onSelect,
  searchPlaceholder = "Search",
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  options: readonly SearchSelectOption[];
  /** Multi-select: values currently checked. */
  selected?: readonly string[];
  onToggle?: (value: string) => void;
  /** Single-select: replaces onToggle, closes the modal on pick. */
  onSelect?: (value: string) => void;
  searchPlaceholder?: string;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { isRTL, t: tr } = useI18n();
  const [q, setQ] = useState("");
  const selectedSet = new Set(selected ?? []);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((o) => o.label.toLowerCase().includes(needle));
  }, [q, options]);

  const close = () => {
    setQ("");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      {/* Tap areas, not accessibility elements: as one, the backdrop folded the
          whole sheet into a single element VoiceOver could not get inside. */}
      <Pressable testID="sheet-backdrop" accessible={false} onPress={close} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
        <Pressable
          testID="sheet-panel"
          accessible={false}
          onPress={(e) => e.stopPropagation()}
          style={{ backgroundColor: t.color.paper, borderTopLeftRadius: t.radius.lg, borderTopRightRadius: t.radius.lg, paddingTop: t.spacing.md, height: "75%" }}
        >
          {title ? (
            <Text style={{ paddingHorizontal: t.spacing.md, marginBottom: t.spacing.sm, fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
              {title}
            </Text>
          ) : null}
          <View style={{ paddingHorizontal: t.spacing.md }}>
            <TextInput
              placeholder={tr(searchPlaceholder)}
              placeholderTextColor={t.color.subtle}
              value={q}
              onChangeText={setQ}
              autoCorrect={false}
              style={{
                borderWidth: t.field.width,
                borderColor: t.field.border,
                borderRadius: t.radius.md,
                backgroundColor: t.field.bg,
                paddingVertical: t.spacing.ms,
                paddingHorizontal: t.spacing.md,
                minHeight: 48,
                fontSize: t.font.size.body,
                fontFamily: t.font.family.ui,
                color: t.color.ink,
                textAlign: isRTL ? "right" : "left",
              }}
            />
          </View>
          <FlatList
            data={results}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            style={{ marginTop: t.spacing.sm }}
            contentContainerStyle={{ paddingBottom: t.spacing.md + insets.bottom }}
            ListEmptyComponent={
              <Text style={{ padding: t.spacing.md, color: t.color.muted, fontSize: t.font.size.meta, textAlign: "center" }}>
                {tr("No matches")}
              </Text>
            }
            renderItem={({ item }) => {
              const checked = selectedSet.has(item.value);
              return (
                <Pressable
                  onPress={() => {
                    if (onSelect) {
                      onSelect(item.value);
                      close();
                    } else {
                      onToggle?.(item.value);
                    }
                  }}
                  style={({ pressed }) => ({
                    flexDirection: isRTL ? "row-reverse" : "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 13,
                    paddingHorizontal: t.spacing.md,
                    backgroundColor: checked ? t.color.primaryTint : pressed ? t.color.surface2 : "transparent",
                  })}
                >
                  <Text raw style={{ flex: 1, color: checked ? t.color.onPrimaryTint : t.color.ink, fontSize: t.font.size.body, fontFamily: checked ? t.font.family.uiBold : t.font.family.ui, textAlign: isRTL ? "right" : "left" }}>
                    {item.label}
                  </Text>
                  {checked ? <Icon name="check" size={t.icon.sm} color={t.color.primary} /> : null}
                </Pressable>
              );
            }}
          />
          {onToggle ? (
            <View style={{ padding: t.spacing.md, borderTopWidth: 1, borderTopColor: t.color.line }}>
              {/* Was a hand-rolled pill: a different radius and a different
                  label size from every other primary action in the app. */}
              <Button label="Done" onPress={close} />
            </View>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** A field that opens a SearchSelectModal — single-select, shows the picked label. */
export function SearchSelectField({
  label,
  value,
  options,
  onChange,
  placeholder = "Select",
  searchPlaceholder,
}: {
  label: string;
  value: string | undefined;
  options: readonly SearchSelectOption[];
  onChange: (value: string | undefined) => void;
  placeholder?: string;
  searchPlaceholder?: string;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const [open, setOpen] = useState(false);
  // A saved value that is no longer (or never was) in the list still shows,
  // instead of the field claiming nothing is set: "Design & Creative" read as
  // "Select" on the company form and a save would have kept it unseen.
  const current = options.find((o) => o.value === value) ?? (value ? { value, label: tr(value) } : undefined);

  const modal = (
    <SearchSelectModal
      visible={open}
      onClose={() => setOpen(false)}
      title={label}
      options={options}
      onSelect={(v) => onChange(v)}
      searchPlaceholder={searchPlaceholder}
    />
  );
  // Refresh: a summary row (see ChoiceRow) instead of a dropdown box.
  if (t.design === "refresh") {
    return (
      <>
        <ChoiceRow label={label} value={current?.label} placeholder={placeholder} onPress={() => setOpen(true)} onClear={() => onChange(undefined)} />
        {modal}
      </>
    );
  }

  return (
    <View style={{ gap: t.spacing.xs }}>
      <Text raw style={{ fontSize: t.font.size.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
        {tr(label)}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={{
          flexDirection: isRTL ? "row-reverse" : "row",
          alignItems: "center",
          gap: t.spacing.ms,
          borderWidth: t.field.width,
          borderColor: t.field.border,
          borderRadius: t.radius.md,
          backgroundColor: t.field.bg,
          paddingHorizontal: t.spacing.md,
          minHeight: 48,
        }}
      >
        <Text raw numberOfLines={1} style={{ flex: 1, color: current ? t.color.ink : t.color.subtle, fontSize: t.font.size.body, textAlign: isRTL ? "right" : "left" }}>
          {current ? current.label : tr(placeholder)}
        </Text>
        {current ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Clear")} hitSlop={8} onPress={(event) => { event.stopPropagation(); onChange(undefined); }}>
            <Icon name="close" size={t.icon.sm} color={t.color.muted} />
          </Pressable>
        ) : null}
        <Icon name="chevronDown" size={t.icon.sm} color={t.color.muted} />
      </Pressable>

      <SearchSelectModal
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        options={options}
        onSelect={(v) => onChange(v)}
        searchPlaceholder={searchPlaceholder}
      />
    </View>
  );
}
