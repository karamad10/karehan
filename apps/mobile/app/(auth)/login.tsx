import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { loginSchema, type LoginInput } from "@karehan/shared";
import { Screen, Text, Input, Button } from "../../src/ui";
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
    <Screen>
      <LanguageSwitcher />
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Welcome back</Text>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" keyboardType="email-address" error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input label="Password" value={field.value} onChangeText={field.onChange}
          secureTextEntry error={fieldState.error?.message} />
      )} />
      {serverError ? <Text raw style={{ color: "#ff3b30" }}>{serverError}</Text> : null}
      <Button label="Log in" loading={formState.isSubmitting} onPress={onSubmit} />
      <Button label="Forgot password?" accent="seeker" onPress={() => router.push("/(auth)/forgot-password")} />
      <Button label="Continue with Google" accent="seeker" onPress={() => signInWithOAuth("google")} />
      <Button label="Continue with Apple" accent="employer" onPress={() => signInWithOAuth("apple")} />
    </Screen>
  );
}
