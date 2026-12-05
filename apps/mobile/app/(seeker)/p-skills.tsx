import { useState } from "react";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Button, Chip, FormLayout, FormSection, Input, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { addSkill, removeSkill, searchPredefined } from "../../src/profile/skills";

export default function EditSkills() {
  const t = useTheme();
  const router = useRouter();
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
    <FormLayout
      title="Skills"
      hint="Changes save as you go. The skills employers search for most are worth adding first."
      footer={<Button label="Done" onPress={() => router.back()} />}
    >
      <FormSection title={i18n.t("Your skills · {count}", { count: (data?.skills ?? []).length })}>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
          {(data?.skills ?? []).length ? (
            (data?.skills ?? []).map((s: any) => <Chip key={s.id} label={s.name} onRemove={() => unlink(s.id)} />)
          ) : (
            <Text style={{ color: t.color.muted }}>No skills yet.</Text>
          )}
        </View>
      </FormSection>
      <FormSection title="Add a skill">
        <Input label="Search or add a skill" icon="search" value={term} onChangeText={onSearch} autoCapitalize="none" />
        {/* Search results are selectable options, so they are Chips. */}
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
          {results.map((r) => (
            <Chip key={r.id} label={`+ ${r.name}`} onPress={() => link(r.name)} />
          ))}
        </View>
        {term.length >= 2 && !results.some((r) => r.name.toLowerCase() === term.toLowerCase()) ? (
          <Button label={i18n.t('Add "{skill}" as a custom skill', { skill: term.trim() })} variant="secondary" onPress={() => link(term)} />
        ) : null}
      </FormSection>
    </FormLayout>
  );
}
