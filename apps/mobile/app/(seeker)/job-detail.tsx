import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Screen, Display, Text, Button, Chip, SectionCard, Avatar } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useJob } from "../../src/jobs/useJob";
import { useBookmarks } from "../../src/jobs/useBookmarks";

export default function JobDetail() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = useJob(id);
  const { isBookmarked, toggle } = useBookmarks();

  if (isLoading || !data?.job) {
    return (
      <Screen>
        <Text>Loading…</Text>
      </Screen>
    );
  }

  const j: any = data.job;
  const c: any = data.company ?? {};
  const sal = j.salary_min
    ? `${j.salary_currency ?? ""} ${j.salary_min}${j.salary_max ? `–${j.salary_max}` : ""}`.trim()
    : "Not disclosed";

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
    >
      <Display style={{ fontSize: t.font.size.display }}>{j.title}</Display>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar
          uri={c.logo_url}
          monogram={(c.company_name?.[0] ?? "•").toUpperCase()}
          size={44}
        />
        <Text style={{ color: t.color.muted }}>
          {[c.company_name, j.location_text].filter(Boolean).join(" · ")}
        </Text>
      </View>
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
        {j.employment_type?.replace("_", " ")} · {j.location_mode} · {sal} · closes{" "}
        {j.application_deadline}
      </Text>
      <SectionCard label="Description">
        <Text style={{ color: "#4A4339" }}>{j.description}</Text>
      </SectionCard>
      {data.skills.length ? (
        <SectionCard label="Required skills">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {data.skills.map((s: string) => (
              <Chip key={s} label={s} />
            ))}
          </View>
        </SectionCard>
      ) : null}
      {c.description ? (
        <SectionCard label={`About ${c.company_name ?? "the company"}`}>
          <Text style={{ color: "#4A4339" }}>{c.description}</Text>
        </SectionCard>
      ) : null}
      <Button
        label={isBookmarked(j.id) ? "Saved ✓" : "Save job"}
        accent="seeker"
        onPress={() => toggle(j.id)}
      />
      <Button label="Apply — coming soon" accent="seeker" disabled onPress={() => {}} />
    </ScrollView>
  );
}
