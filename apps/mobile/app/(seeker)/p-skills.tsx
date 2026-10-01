import { useState } from "react";
import { View } from "react-native";
import { Display, Input, Button, Chip, KeyboardFormScrollView } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { addSkill, removeSkill, searchPredefined } from "../../src/profile/skills";

export default function EditSkills() {
  const t = useTheme();
  const i18n = useI18n();
  const { uid, data, invalidate } = useSeekerProfile();
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<{ id: string; name: string }[]>([]);

  const onSearch = async (x: string) => {
    setTerm(x);
    setResults(x.length >= 2 ? await searchPredefined(x) : []);
  };

  const link = async (name: string) => {
    if (uid) {
      await addSkill(name);
      setTerm("");
      setResults([]);
      invalidate();
    }
  };

  const unlink = async (id: string) => {
    if (uid) {
      await removeSkill(uid, id);
      invalidate();
    }
  };

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}
    >
      <Display style={{ fontSize: 22 }}>Skills</Display>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {(data?.skills ?? []).map((s: any) => (
          <Chip key={s.id} label={s.name} onRemove={() => unlink(s.id)} />
        ))}
      </View>
      <Input
        label="Search or add a skill"
        value={term}
        onChangeText={onSearch}
        autoCapitalize="none"
      />
      {/* Search results were <Text onPress> — no accessibility role, no tap
          target. They are selectable options, so they are Chips. */}
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
        {results.map((r) => (
          <Chip key={r.id} label={r.name} onPress={() => link(r.name)} />
        ))}
      </View>
      {term.length >= 2 && !results.some((r) => r.name.toLowerCase() === term.toLowerCase()) ? (
        <Button label={i18n.t('Add "{skill}" as a custom skill', { skill: term.trim() })} onPress={() => link(term)} />
      ) : null}
    </KeyboardFormScrollView>
  );
}
