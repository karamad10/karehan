import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Screen, Display, Text, Input, Button, ServerError, FormNotice } from "../../src/ui";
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
  const { signOut, resendVerification, verifyEmailOtp, pendingVerificationEmail } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  // The route param only exists when this screen was opened from a link that
  // carried it. Sign-up parks the address on the auth context instead, so the
  // code field and the resend button are here every time — not only sometimes.
  const email = params.email ?? pendingVerificationEmail ?? undefined;
  const { t } = useI18n();
  const theme = useTheme();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    timer.current = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [cooldown]);

  const onVerify = async () => {
    setNote(undefined);
    if (!email) return setError(t("We don't know which address to verify. Sign in again to continue."));
    if (code.trim().length < OTP_MIN_LENGTH) {
      return setError(t("Enter the full code ({min}–{max} digits).", { min: OTP_MIN_LENGTH, max: OTP_MAX_LENGTH }));
    }
    setBusy(true); setError(undefined);
    const { error } = await verifyEmailOtp(email, code);
    setBusy(false);
    if (error) setError(error); // success → the root guard routes the user in
  };

  const onResend = async () => {
    if (cooldown > 0 || resending) return;
    setNote(undefined);
    if (!email) return setError(t("We don't know which address to verify. Sign in again to continue."));
    setError(undefined);
    setResending(true);
    const { error } = await resendVerification(email);
    setResending(false);
    if (error) setError(error);
    else { setNote(t("Confirmation email sent again. Check your inbox and spam folder.")); setCooldown(RESEND_COOLDOWN); }
  };

  return (
    <Screen scroll>
      <Display style={{ fontSize: 26, letterSpacing: -0.5 }}>Verify your email</Display>
      <Text raw style={{ color: theme.color.muted }}>
        {email
          ? t("We sent a code to {email}. Enter it below, or tap the link in the email.", { email })
          : t("We sent you a confirmation link. Open it on this device to finish signing in.")}
      </Text>

      {email ? (
        <Input
          testID="verify-code"
          label="Verification code"
          value={code}
          onChangeText={(x) => { setError(undefined); setCode(x.replace(/\D/g, "").slice(0, OTP_MAX_LENGTH)); }}
          keyboardType="number-pad"
          maxLength={OTP_MAX_LENGTH}
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          placeholder="123456"
        />
      ) : null}

      {error ? <ServerError message={error} /> : null}
      {note ? <FormNotice title="Code sent" message={note} /> : null}

      {email ? <Button label="Verify" loading={busy} onPress={onVerify} /> : null}
      {/* Always rendered: a code that never arrived is the single most common
          reason to be on this screen, and it used to be reachable only when the
          screen happened to know the address. */}
      <Button
        label={cooldown > 0 ? `${t("Resend code")} (${cooldown}s)` : t("Resend code")}
        variant="secondary"
        disabled={cooldown > 0}
        loading={resending}
        onPress={onResend}
      />
      <Button label="Use a different account" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
