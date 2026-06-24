import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Screen, Button, AuthNotice, Text } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";

export default function VerifyEmailScreen() {
  const { signOut, resendVerification } = useAuth();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { t } = useI18n();
  const theme = useTheme();
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState(false);

  const resend = async () => {
    if (!email) return;
    setBusy(true);
    const { error } = await resendVerification(email);
    setBusy(false);
    setNote(error ?? t("Confirmation email sent again."));
  };

  return (
    <Screen>
      <AuthNotice
        title="Verify your email"
        body="We sent you a confirmation link. Open it on this device to finish signing in."
      >
        {email ? <Button label="Resend email" variant="secondary" loading={busy} onPress={resend} /> : null}
        <Button label="Use a different account" variant="ghost" onPress={signOut} />
        {note ? <Text style={{ color: theme.color.muted, fontSize: theme.font.size.meta }}>{note}</Text> : null}
      </AuthNotice>
    </Screen>
  );
}
