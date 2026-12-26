import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COUNTRIES } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { Flag } from "./Flag";

// Searchable country list shared by CountrySelect (#1) and PhoneInput (#3).
// Type-to-filter so a 248-item list is usable on mobile.
export function CountryPickerModal({
  visible,
  onClose,
  onSelect,
  showDial,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (code: string) => void;
  showDial?: boolean;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { language, isRTL, t: tr } = useI18n();
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.en.toLowerCase().includes(needle) ||
        c.ar.includes(needle) ||
        c.code.toLowerCase().includes(needle) ||
        c.dial.includes(needle),
    );
  }, [q]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Tap areas, not accessibility elements: as one, the backdrop folded the
          whole sheet into a single element VoiceOver could not get inside. */}
      <Pressable testID="sheet-backdrop" accessible={false} onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
        <Pressable
          testID="sheet-panel"
          accessible={false}
          onPress={(e) => e.stopPropagation()}
          style={{ backgroundColor: t.color.paper, borderTopLeftRadius: t.radius.lg, borderTopRightRadius: t.radius.lg, paddingTop: t.spacing.md, height: "75%" }}
        >
          <View style={{ paddingHorizontal: t.spacing.md }}>
            <TextInput
              placeholder={tr("Search country")}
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
            keyExtractor={(c) => c.code}
            keyboardShouldPersistTaps="handled"
            style={{ marginTop: t.spacing.sm }}
            // Without this the last country sits under the gesture bar.
            contentContainerStyle={{ paddingBottom: t.spacing.md + insets.bottom }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => { onSelect(item.code); onClose(); }}
                style={({ pressed }) => ({
                  flexDirection: isRTL ? "row-reverse" : "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 13,
                  paddingHorizontal: t.spacing.md,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Flag emoji={item.flag} code={item.code} size={t.font.size.lg} />
                <Text raw style={{ flex: 1, color: t.color.ink, fontSize: t.font.size.body, textAlign: isRTL ? "right" : "left" }}>
                  {language === "ar" ? item.ar : item.en}
                </Text>
                {showDial ? <Text raw style={{ color: t.color.muted, fontSize: t.font.size.body }}>{item.dial}</Text> : null}
              </Pressable>
            )}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
