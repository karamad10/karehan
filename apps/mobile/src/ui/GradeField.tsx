import { View } from "react-native";
import { GRADE_CLASSES, GRADE_SYSTEM_OPTIONS, GRADING_SYSTEMS, gradeRangeHint } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { PillPicker } from "./PillPicker";
import { Input } from "./Input";
import { Text } from "./Text";

// Grade with a grading-system selector (audit #6). Optional: no system → no
// grade input. Numeric systems show a range hint + numeric keypad; class-based
// shows a pill selector. Validation errors come from the caller (schema).
export function GradeField({
  system,
  grade,
  onSystemChange,
  onGradeChange,
  error,
}: {
  system?: string | null;
  grade?: string | null;
  onSystemChange: (system: string) => void;
  onGradeChange: (grade: string) => void;
  error?: string;
}) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const isNumeric = GRADING_SYSTEMS.some((s) => s.key === system);
  const hint = gradeRangeHint(system);

  return (
    <View style={{ gap: t.spacing.ms }}>
      <PillPicker
        label={tr("Grade (optional)")}
        options={GRADE_SYSTEM_OPTIONS.map((o) => ({ value: o.key, label: tr(o.label) }))}
        selected={system ?? undefined}
        onSelect={(v) => {
          onSystemChange(v ?? "");
          onGradeChange("");
        }}
      />
      {isNumeric ? (
        <Input
          label="Grade"
          value={grade ?? ""}
          onChangeText={(x) => onGradeChange(x.replace(/[^0-9.]/g, ""))}
          keyboardType="number-pad"
          placeholder={hint ?? undefined}
          error={error}
        />
      ) : system === "class" ? (
        <View style={{ gap: t.spacing.xs }}>
          <PillPicker
            options={GRADE_CLASSES.map((c) => ({ value: c, label: tr(c) }))}
            selected={grade ?? undefined}
            onSelect={(v) => onGradeChange(v ?? "")}
          />
          {error ? (
            <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
              {tr(error)}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
