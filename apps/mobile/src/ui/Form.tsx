import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { KeyboardFormScrollView } from "./KeyboardFormScrollView";
import { Text } from "./Text";
import { PageTitle } from "./PageTitle";
import { Button } from "./Button";

/**
 * An edit screen: title and hint at the top, grouped sections in the middle,
 * and the primary action pinned to the bottom so it is never a scroll away.
 *
 * The edit screens used to be one long column of fields with Save at the very
 * end: on a phone the button sat below the keyboard and the fold, and nothing
 * said which fields belonged together.
 */
export function FormLayout({
  title,
  hint,
  children,
  footer,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  /** The pinned action(s), usually one Save button. */
  footer: ReactNode;
}) {
  const t = useTheme();
  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <KeyboardFormScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xl }}
      >
        <View style={{ gap: t.spacing.xs, marginBottom: t.spacing.xs }}>
          {/* The shared header: Back and the header icons come with it on a pushed screen. */}
          <PageTitle title={title} />
          {hint ? (
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>{hint}</Text>
          ) : null}
        </View>
        {children}
      </KeyboardFormScrollView>
      <View
        style={{
          paddingHorizontal: t.screenPadding,
          paddingTop: t.spacing.md,
          paddingBottom: t.spacing.sm,
          borderTopWidth: 1,
          borderTopColor: t.color.line,
          backgroundColor: t.color.paper,
        }}
      >
        {footer}
      </View>
    </SafeAreaView>
  );
}

/** A titled group of related fields on a card. */
export function FormSection({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <View
      style={{
        backgroundColor: t.color.surface,
        borderRadius: t.radius.lg,
        borderWidth: t.card.borderWidth,
        borderColor: t.color.line,
        padding: t.spacing.md,
        gap: t.spacing.md,
        ...t.card.shadow,
      }}
    >
      {title ? (
        <Text
          style={{
            color: t.color.ink,
            fontFamily: t.font.family.uiBold,
            fontSize: t.font.size.title,
            lineHeight: t.font.line.title,
            textAlign: isRTL ? "right" : "left",
          }}
        >
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/**
 * The pinned save action for an edit screen.
 *
 * Disabled until something has changed, so "Save" never means "go back"; after
 * a successful save it says so ("Saved ✓") for a moment before `onDone` runs,
 * instead of the screen vanishing with no sign the change took.
 *
 * `onSave` resolves true on success; anything else keeps the screen open
 * (the caller shows its own error).
 */
export function SaveBar({
  dirty,
  saving,
  onSave,
  onDone,
  label = "Save changes",
  idleLabel = "No changes yet",
}: {
  /** Shown while nothing has changed (an add form: "Fill in the job to add it"). */
  idleLabel?: string;
  dirty: boolean;
  saving?: boolean;
  onSave: () => Promise<boolean | void>;
  onDone?: () => void;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const press = async () => {
    setBusy(true);
    try {
      const ok = await onSave();
      if (ok === false) return;
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        onDone?.();
      }, 900);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      label={saved ? "Saved ✓" : dirty ? label : idleLabel}
      icon={saved ? undefined : dirty ? "check" : undefined}
      loading={busy || saving}
      disabled={!dirty || saved}
      onPress={press}
    />
  );
}
