import { useState } from "react";
import { Switch, View } from "react-native";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  EMAIL_ALREADY_REGISTERED,
  signUpSchema,
  type AccountKind,
  type SignUpInput,
  type SignupRole,
} from "@talentsouq/shared";
import { Screen, Input, Button, ServerError, FormNotice, AuthHeader, AuthDivider, Text } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { SocialSignInButtons } from "../../src/auth/SocialSignInButtons";
import { TermsAgreement } from "../../src/auth/TermsAgreement";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";

export default function SignUpScreen() {
  const { role, kind } = useLocalSearchParams<{ role: SignupRole; kind?: AccountKind }>();
  const accountKind: AccountKind | undefined = kind === "individual" ? "individual" : undefined;
  const router = useRouter();
  const i18n = useI18n();
  const { signUpWithEmail, signInWithOAuth, turnOffJobMatchEmails } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const [notice, setNotice] = useState<{ kind: "sent" | "exists"; email: string }>();
  const [socialProvider, setSocialProvider] = useState<"google" | "apple">();
  const [agreed, setAgreed] = useState(false);
  const [needsAgreement, setNeedsAgreement] = useState(false);
  // Job seekers only: daily job match emails, on unless they switch it off.
  const isSeeker = (role ?? "job_seeker") === "job_seeker" && accountKind === undefined;
  const [jobMatchEmail, setJobMatchEmail] = useState(true);
  const t = useTheme();
  /** Every way to create an account goes through the Terms first. */
  const requireAgreement = () => {
    if (agreed) return true;
    setNeedsAgreement(true);
    return false;
  };
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { full_name: "", email: "", password: "", role: role ?? "job_seeker" },
  });

  const submitForm = handleSubmit(async (values) => {
    setServerError(undefined);
    setNotice(undefined);
    const email = values.email.trim().toLowerCase();
    const { error } = await signUpWithEmail(
      values.email,
      values.password,
      values.role,
      accountKind,
      values.full_name,
      isSeeker ? jobMatchEmail : undefined,
    );
    // The sentinel is what GoTrue's anti-enumeration response is decoded into,
    // but a project with enumeration protection off returns the real message —
    // both mean the same thing to the user and neither may be swallowed.
    if (error && (error === EMAIL_ALREADY_REGISTERED || /already registered|already exists/i.test(error))) {
      setNotice({ kind: "exists", email });
      return;
    }
    if (error) return setServerError(error);
    setNotice({ kind: "sent", email });
  });

  const onSubmit = () => {
    if (requireAgreement()) void submitForm();
  };

  const onSocialSignUp = async (provider: "google" | "apple") => {
    if (!requireAgreement()) return;
    setServerError(undefined);
    setSocialProvider(provider);
    const { error } = await signInWithOAuth(provider, role ?? "job_seeker");
    setSocialProvider(undefined);
    if (error) return setServerError(error);
    // Signed in by now: record a "no emails" choice (best effort; it can be changed in Settings).
    if (isSeeker && !jobMatchEmail) {
      await turnOffJobMatchEmails();
    }
  };

  return (
    <Screen scroll>
      <AuthHeader
        eyebrow="Get started"
        title="Create your account"
        subtitle={
          accountKind === "individual"
            ? "Search verified talent across MENA. No company account needed."
            : role === "employer"
              ? "Hire faster. Post once, reach everyone."
              : "Find the right opportunity for your future."
        }
      />
      <LanguageSwitcher />
      <Controller control={control} name="full_name" render={({ field, fieldState }) => (
        <Input testID="signup-name" label="Full name" value={field.value} onChangeText={field.onChange}
          autoCapitalize="words" autoComplete="name" textContentType="name" returnKeyType="next"
          maxLength={120} error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input testID="signup-email" label="Email" value={field.value} onChangeText={(value) => {
          setNotice(undefined);
          setServerError(undefined);
          field.onChange(value);
        }}
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          textContentType="username" autoComplete="email" importantForAutofill="yes" returnKeyType="next"
          error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input testID="signup-password" label="Password" value={field.value} onChangeText={(value) => {
          setNotice(undefined);
          setServerError(undefined);
          field.onChange(value);
        }}
          secureTextEntry textContentType="newPassword" autoComplete="new-password"
          importantForAutofill="yes" passwordRules="minlength: 8;"
          returnKeyType="go" error={fieldState.error?.message} />
      )} />
      {notice?.kind === "sent" ? (
        <FormNotice
          title="Confirmation email sent"
          message={i18n.t("We sent a 6-digit code and confirmation link to {email}. Check your inbox and spam folder.", { email: notice.email })}
        />
      ) : null}
      {notice?.kind === "exists" ? (
        <>
          <FormNotice
            tone="info"
            title="Email already registered"
            message={i18n.t("{email} already has an account. Sign in instead, or use Forgot password if needed.", { email: notice.email })}
          />
          <Button
            label="Log in instead"
            variant="secondary"
            onPress={() => router.push("/(auth)/login")}
          />
        </>
      ) : null}
      {isSeeker ? (
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Text style={{ flex: 1, fontSize: t.font.size.meta, color: t.color.ink }}>{i18n.t("Send me daily job matches by email")}</Text>
          <Switch
            value={jobMatchEmail}
            onValueChange={setJobMatchEmail}
            accessibilityLabel={i18n.t("Send me daily job matches by email")}
          />
        </View>
      ) : null}
      <TermsAgreement
        checkbox
        value={agreed}
        onValueChange={(v) => {
          setAgreed(v);
          if (v) setNeedsAgreement(false);
        }}
        error={needsAgreement}
      />
      {serverError ? <ServerError message={serverError} /> : null}
      <Button label="Create account" loading={formState.isSubmitting} onPress={onSubmit} />
      <Button label="I already have an account" variant="ghost" onPress={() => router.push("/(auth)/login")} />
      <AuthDivider label="or continue with" />
      <SocialSignInButtons busy={socialProvider} onPress={onSocialSignUp} />
    </Screen>
  );
}
