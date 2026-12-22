import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetRequestSchema } from "@talentsouq/shared";
import { Screen, Text, Input, Button, AuthNotice, ServerError } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

type FormInput = { email: string };

export default function ForgotPasswordScreen() {
  const { requestPasswordReset } = useAuth();
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<FormInput>({
    resolver: zodResolver(resetRequestSchema), defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    // Whether the address exists stays deliberately vague, but a rate limit, a
    // mailer outage or a dead connection are all the user's problem to act on
    // and used to be dropped on the floor behind a fake "check your email".
    const { error } = await requestPasswordReset(values.email);
    if (error) return setServerError(error);
    setSent(true);
  });

  if (sent) {
    return (
      <Screen>
        <LanguageSwitcher />
        <AuthNotice
          title="Check your email"
          body="We sent a password reset link if that account exists. Check your inbox and spam folder."
        />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <LanguageSwitcher />
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Reset your password</Text>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input testID="forgot-email" label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          textContentType="username" autoComplete="email" error={fieldState.error?.message} />
      )} />
      {serverError ? <ServerError message={serverError} /> : null}
      <Button label="Send reset link" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
