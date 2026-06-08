import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetRequestSchema } from "@karehan/shared";
import { Screen, Text, Input, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

type FormInput = { email: string };

export default function ForgotPasswordScreen() {
  const { requestPasswordReset } = useAuth();
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, formState } = useForm<FormInput>({
    resolver: zodResolver(resetRequestSchema), defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    await requestPasswordReset(values.email);
    setSent(true);
  });

  if (sent) {
    return (
      <Screen>
        <LanguageSwitcher />
        <Text style={{ fontSize: 22, fontWeight: "800" }}>Check your email</Text>
        <Text style={{ color: "#6b7280" }}>We sent a password reset link if that account exists.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <LanguageSwitcher />
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Reset your password</Text>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" keyboardType="email-address" error={fieldState.error?.message} />
      )} />
      <Button label="Send reset link" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
