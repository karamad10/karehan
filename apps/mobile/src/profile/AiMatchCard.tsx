import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { SectionCard, Input, Button, Checkbox, Chip, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMatchIntent } from "./useMatchIntent";
import type { MatchAudience } from "@talentsouq/shared";

// The "AI companion" setup card. The user describes — in their own words — the
// jobs they want (seeker) or the candidates they want (employer); we parse it
// into structured intent and, when enabled, the weekly matcher brings back
// ranked results. Shared by both profile screens via the `audience` prop.
export function AiMatchCard({ audience }: { audience: MatchAudience }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const router = useRouter();
  const { data, isLoading, save, setEnabled } = useMatchIntent(audience);
  // `null` = untouched → show the server value; a string = the user is editing.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? data?.intentText ?? "";

  const placeholder =
    audience === "seeker"
      ? "e.g. Senior HR leader looking for people & transformation roles in the UAE, remote or hybrid, 250k+ AED. Strong in org design and change management."
      : "e.g. Looking for a mid-level React Native engineer in Riyadh, on-site, with strong TypeScript and some Supabase experience.";

  const dirty = data ? text.trim() !== (data.intentText ?? "").trim() : false;
  const parsed = data?.parsed ?? null;

  return (
    <SectionCard label="AI job companion" icon="premium">
      <View style={{ gap: t.spacing.sm }}>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {tr(
            audience === "seeker"
              ? "Describe what you're looking for. Your AI companion searches for you and brings back matches every week."
              : "Describe who you want to hire. Your AI companion surfaces matching candidates for you every week.",
          )}
        </Text>

        <Input
          label="In your own words"
          value={text}
          onChangeText={setDraft}
          multiline
          placeholder={placeholder}
          maxLength={4000}
          autoCapitalize="sentences"
        />

        <Button
          label={dirty || !parsed ? "Save & analyze" : "Update"}
          icon="premium"
          onPress={() => save.mutate(text, { onSuccess: () => setDraft(null) })}
          loading={save.isPending}
          disabled={isLoading || (!dirty && !!parsed)}
        />

        {save.isError ? (
          <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>
            {tr("Couldn't analyze that just now. Please try again.")}
          </Text>
        ) : null}

        {parsed ? (
          <View style={{ gap: t.spacing.xs }}>
            <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              {tr("Here's what I understood")}
            </Text>
            <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body }}>
              {parsed.summary}
            </Text>
            {parsed.skills.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                {parsed.skills.slice(0, 8).map((s) => (
                  <Chip key={s.term} label={s.term} />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {parsed ? (
          <Checkbox
            label="Bring me weekly matches"
            value={data?.enabled ?? false}
            onValueChange={(v) => setEnabled.mutate(v)}
          />
        ) : null}

        {data?.enabled ? (
          <Button
            label="View my matches"
            variant="secondary"
            size="sm"
            onPress={() => router.push(audience === "seeker" ? "/(seeker)/matches" : "/(employer)/matches")}
          />
        ) : null}
      </View>
    </SectionCard>
  );
}
