import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Screen, Display, Text, Input, Button, ServerError } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";

const RESEND_COOLDOWN = 30;

export default function VerifyEmailScreen() {
  const { signOut, resendVerification, verifyEmailOtp } = useAuth();
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { t } = useI18n();
  const theme = useTheme();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    timer.current = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [cooldown]);

  const onVerify = async () => {
    if (!email || code.trim().length < 6) return;
    setBusy(true); setError(undefined); setNote(undefined);
    const { error } = await verifyEmailOtp(email, code);
    setBusy(false);
    if (error) setError(error); // success → the root guard routes the user in
  };

  const onResend = async () => {
    if (!email || cooldown > 0) return;
    setError(undefined);
    const { error } = await resendVerification(email);
    if (error) setError(error);
    else { setNote(t("Confirmation email sent again.")); setCooldown(RESEND_COOLDOWN); }
  };

  return (
    <Screen scroll>
      <Display style={{ fontSize: 26, letterSpacing: -0.5 }}>Verify your email</Display>
      <Text style={{ color: theme.color.muted }}>
        {email
          ? `${t("We sent a 6-digit code to")} ${email}. ${t("Enter it below, or tap the link in the email.")}`
          : t("We sent you a confirmation link. Open it on this device to finish signing in.")}
      </Text>

      {email ? (
        <>
          <Input
            label="6-digit code"
            value={code}
            onChangeText={(x) => setCode(x.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            placeholder="123456"
          />
          {error ? <ServerError message={error} /> : null}
          <Button label="Verify" loading={busy} onPress={onVerify} />
          <Button
            label={cooldown > 0 ? `${t("Resend code")} (${cooldown}s)` : t("Resend code")}
            variant="secondary"
            onPress={onResend}
          />
        </>
      ) : (
        error ? <ServerError message={error} /> : null
      )}

      {note ? <Text style={{ color: theme.color.muted, fontSize: theme.font.size.meta }}>{note}</Text> : null}
      <Button label="Use a different account" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
