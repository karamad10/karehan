import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Screen, Display, Text, Input, Button, ServerError } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";

const RESEND_COOLDOWN = 30;

/**
 * Supabase allows an email OTP of 6-10 digits (`mailer_otp_length`). The app
 * used to hard-code 6 and truncate anything longer, so when the hosted project
 * was set to 8 the pasted code was silently cut to its first 6 digits and every
 * verification failed with no clue why. Accept the whole supported range and
 * let the server decide what is valid.
 */
const OTP_MIN_LENGTH = 6;
const OTP_MAX_LENGTH = 10;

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
    if (!email || code.trim().length < OTP_MIN_LENGTH) return;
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
          ? `${t("We sent a code to")} ${email}. ${t("Enter it below, or tap the link in the email.")}`
          : t("We sent you a confirmation link. Open it on this device to finish signing in.")}
      </Text>

      {email ? (
        <>
          <Input
            label="Verification code"
            value={code}
            onChangeText={(x) => setCode(x.replace(/\D/g, "").slice(0, OTP_MAX_LENGTH))}
            keyboardType="number-pad"
            maxLength={OTP_MAX_LENGTH}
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
