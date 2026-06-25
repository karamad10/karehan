import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { newPasswordSchema } from "@talentsouq/shared";
import { Screen, Display, Text, Input, Button, ServerError } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { useTheme } from "../../src/theme/useTheme";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

type FormInput = { password: string; confirm: string };

export default function SetNewPasswordScreen() {
  const { setNewPassword } = useAuth();
  const theme = useTheme();
  const [serverError, setServerError] = useState<string>();
  const [succeeded, setSucceeded] = useState(false);

  const { control, handleSubmit, formState } = useForm<FormInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    const { error } = await setNewPassword(values.password);
    if (error) {
      setServerError(error);
    } else {
      setSucceeded(true);
      // Success: the root guard will redirect once `recovering` clears in AuthProvider.
    }
  });

  if (succeeded) {
    return (
      <Screen>
        <LanguageSwitcher />
        <Display style={{ fontSize: 28, letterSpacing: -0.5 }}>Password updated!</Display>
        <Text style={{ color: theme.color.muted }}>You are now signed in with your new password.</Text>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <LanguageSwitcher />
      <Display style={{ fontSize: 28, letterSpacing: -0.5 }}>Set new password</Display>
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <Input
            label="New password"
            value={field.value}
            onChangeText={field.onChange}
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="confirm"
        render={({ field, fieldState }) => (
          <Input
            label="Confirm password"
            value={field.value}
            onChangeText={field.onChange}
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
            error={fieldState.error?.message}
          />
        )}
      />
      {serverError ? <ServerError message={serverError} /> : null}
      <Button label="Update password" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
