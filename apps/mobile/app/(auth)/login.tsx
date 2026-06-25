import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { loginSchema, type LoginInput } from "@talentsouq/shared";
import { Screen, Display, Input, Button, ServerError } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

export default function LoginScreen() {
  const router = useRouter();
  const { signInWithEmail, signInWithOAuth } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const { error } = await signInWithEmail(values.email, values.password);
    if (error) setServerError(error); // success → root guard redirects
  });

  return (
    <Screen scroll>
      <LanguageSwitcher />
      <Display style={{ fontSize: 28, letterSpacing: -0.5 }}>Welcome back</Display>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          textContentType="username" autoComplete="email" returnKeyType="next"
          error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input label="Password" value={field.value} onChangeText={field.onChange}
          secureTextEntry textContentType="password" autoComplete="current-password"
          returnKeyType="go" error={fieldState.error?.message} />
      )} />
      {serverError ? <ServerError message={serverError} /> : null}
      <Button label="Log in" loading={formState.isSubmitting} onPress={onSubmit} />
      <Button label="Forgot password?" variant="ghost" onPress={() => router.push("/(auth)/forgot-password")} />
      <Button label="Continue with Google" variant="secondary" onPress={() => signInWithOAuth("google")} />
      <Button label="Continue with Apple" variant="secondary" onPress={() => signInWithOAuth("apple")} />
    </Screen>
  );
}
