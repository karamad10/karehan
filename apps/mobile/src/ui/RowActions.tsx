import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { confirmDelete } from "../lib/confirm";
import { Icon, type IconName } from "./Icon";

// Edit/Delete affordances for repeated-entry lists (audit #5): visible icon
// buttons with 44×44 tap targets and a confirmation before deleting. RTL-aware.
export function RowActions({ onEdit, onDelete }: { onEdit?: () => void; onDelete: () => void }) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();

  const btn = (icon: IconName, color: string, onPress: () => void, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(label)}
      onPress={onPress}
      hitSlop={6}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Icon name={icon} size={18} color={color} />
    </Pressable>
  );

  return (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row" }}>
      {onEdit ? btn("edit", t.color.primary, onEdit, "Edit") : null}
      {btn("trash", t.color.danger, () => confirmDelete(tr, onDelete), "Delete")}
    </View>
  );
}
