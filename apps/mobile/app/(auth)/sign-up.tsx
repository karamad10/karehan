import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import { signUpSchema, type SignUpInput, type SignupRole } from "@karehan/shared";
import { Screen, Text, Input, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

export default function SignUpScreen() {
  const { role } = useLocalSearchParams<{ role: SignupRole }>();
  const router = useRouter();
  const { signUpWithEmail, signInWithOAuth } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: "", password: "", role: role ?? "job_seeker" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const { error } = await signUpWithEmail(values.email, values.password, values.role);
    if (error) return setServerError(error);
    router.replace("/(verify)/verify-email");
  });

  return (
    <Screen>
      <LanguageSwitcher />
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Create your account</Text>
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" keyboardType="email-address" error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input label="Password" value={field.value} onChangeText={field.onChange}
          secureTextEntry error={fieldState.error?.message} />
      )} />
      {serverError ? <Text raw style={{ color: "#ff3b30" }}>{serverError}</Text> : null}
      <Button label="Create account" accent={role === "employer" ? "employer" : "seeker"}
        loading={formState.isSubmitting} onPress={onSubmit} />
      <Button label="I already have an account" accent="seeker" onPress={() => router.push("/(auth)/login")} />
      <Button label="Continue with Google" accent="seeker" onPress={() => signInWithOAuth("google", role)} />
      <Button label="Continue with Apple" accent="employer" onPress={() => signInWithOAuth("apple", role)} />
    </Screen>
  );
}
