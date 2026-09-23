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
      // No hitSlop: the box is already 44×44. Padding it further made the Edit
      // and Delete targets overlap, so a near-miss on Edit could land on a
      // destructive action.
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icon} size={t.icon.md} color={color} />
    </Pressable>
  );

  return (
    <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.xs }}>
      {onEdit ? btn("edit", t.color.primary, onEdit, "Edit") : null}
      {btn("trash", t.color.danger, () => confirmDelete(tr, onDelete), "Delete")}
    </View>
  );
}
