import { useState } from "react";
import { View } from "react-native";
import { SectionCard, Button, Text, Icon } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useProfileAssist, type CvDraft } from "./useProfileAssist";

const TIPS = [
  "Add a professional photo — profiles with one get noticeably more views.",
  "Write a headline that names your role and specialty (not just a job title).",
  "Quantify achievements: \"cut time-to-hire by 30%\" beats \"responsible for hiring\".",
  "List at least 5 relevant skills so you show up in more searches.",
  "Keep your CV current and tailored to the roles you actually want.",
];

// AI + static helpers for building a strong profile: draft CV content, improve
// the bio, and a quick tips checklist. Seeker-only.
export function ProfileHelpers() {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { draftCv, improveBio, saveBio } = useProfileAssist();
  const [cv, setCv] = useState<CvDraft | null>(null);
  const [bio, setBio] = useState<string | null>(null);

  const box = { backgroundColor: t.color.surface2, borderRadius: t.radius.md, padding: t.spacing.sm, gap: 6 } as const;

  return (
    <>
      <SectionCard label="CV helper" icon="doc">
        <View style={{ gap: t.spacing.sm }}>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {tr("Let AI draft a professional summary and highlight bullets from your profile.")}
          </Text>
          <Button
            label={cv ? "Redraft" : "Draft my CV summary"}
            icon="premium"
            size="sm"
            loading={draftCv.isPending}
            onPress={() => draftCv.mutate(undefined, { onSuccess: setCv })}
          />
          {draftCv.isError ? (
            <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>{tr("Couldn't draft that. Please try again.")}</Text>
          ) : null}
          {cv ? (
            <View style={{ gap: t.spacing.sm }}>
              <View style={box}>
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{tr("SUMMARY")}</Text>
                <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body }}>{cv.summary}</Text>
              </View>
              {cv.highlights.length ? (
                <View style={box}>
                  <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>{tr("HIGHLIGHTS")}</Text>
                  {cv.highlights.map((h, i) => (
                    <Text key={i} raw style={{ color: t.color.ink, fontSize: t.font.size.meta }}>{`•  ${h}`}</Text>
                  ))}
                </View>
              ) : null}
              <Button
                label="Use summary as my bio"
                variant="secondary"
                size="sm"
                loading={saveBio.isPending}
                onPress={() => saveBio.mutate(cv.summary)}
              />
            </View>
          ) : null}
        </View>
      </SectionCard>

      <SectionCard label="Improve my bio" icon="premium">
        <View style={{ gap: t.spacing.sm }}>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {tr("Rewrite your bio into a more compelling, professional summary.")}
          </Text>
          <Button
            label={bio ? "Try again" : "Improve my bio"}
            icon="premium"
            size="sm"
            loading={improveBio.isPending}
            onPress={() => improveBio.mutate(undefined, { onSuccess: setBio })}
          />
          {improveBio.isError ? (
            <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>{tr("Couldn't rewrite that. Please try again.")}</Text>
          ) : null}
          {bio ? (
            <View style={{ gap: t.spacing.sm }}>
              <View style={box}>
                <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body }}>{bio}</Text>
              </View>
              <Button
                label="Save this bio"
                variant="secondary"
                size="sm"
                loading={saveBio.isPending}
                onPress={() => saveBio.mutate(bio)}
              />
            </View>
          ) : null}
        </View>
      </SectionCard>

      <SectionCard label="Profile tips" icon="verified">
        <View style={{ gap: 8 }}>
          {TIPS.map((tip, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
              <Icon name="check" size={t.icon.xs} color={t.color.primary} />
              <Text raw style={{ flex: 1, color: t.color.ink, fontSize: t.font.size.meta }}>{tr(tip)}</Text>
            </View>
          ))}
        </View>
      </SectionCard>
    </>
  );
}
