import { createClient } from "@supabase/supabase-js";
import { ANON, SERVICE, URL, makeUser, rnd, wsOpts } from "./helpers";

// B10: abusing password reset and sign-in.
const service = createClient(URL, SERVICE, wsOpts);
const anon = () => createClient(URL, ANON, { ...wsOpts, auth: { persistSession: false, autoRefreshToken: false } });
const PASSWORD = "Sup3rSecret";

async function account() {
  const u = await makeUser("job_seeker");
  const { data } = await u.client.auth.getUser();
  return { ...u, email: data.user!.email! };
}
const resetCode = async (email: string) => {
  const { data, error } = await service.auth.admin.generateLink({ type: "recovery", email });
  if (error) throw error;
  return data.properties!.email_otp;
};

it("a reset code is too long to guess", async () => {
  const u = await account();
  expect(await resetCode(u.email)).toMatch(/^\d{8,}$/);
  await service.auth.admin.deleteUser(u.id);
});

it("a reset code works once, only for its own account", async () => {
  const [victim, other] = [await account(), await account()];
  const code = await resetCode(other.email);
  expect((await anon().auth.verifyOtp({ email: victim.email, token: code, type: "recovery" })).data.session).toBeNull();
  expect((await anon().auth.verifyOtp({ email: other.email, token: code, type: "recovery" })).data.session).not.toBeNull();
  expect((await anon().auth.verifyOtp({ email: other.email, token: code, type: "recovery" })).data.session).toBeNull();
  for (const u of [victim, other]) await service.auth.admin.deleteUser(u.id);
});

it("asking for a new code cancels the previous one", async () => {
  const u = await account();
  const first = await resetCode(u.email);
  const second = await resetCode(u.email);
  if (first !== second) {
    expect((await anon().auth.verifyOtp({ email: u.email, token: first, type: "recovery" })).data.session).toBeNull();
  }
  expect((await anon().auth.verifyOtp({ email: u.email, token: second, type: "recovery" })).data.session).not.toBeNull();
  await service.auth.admin.deleteUser(u.id);
});

it("a new password signs every other device out", async () => {
  const u = await account();
  const thief = anon();
  await thief.auth.signInWithPassword({ email: u.email, password: PASSWORD });
  const owner = anon();
  await owner.auth.verifyOtp({ email: u.email, token: await resetCode(u.email), type: "recovery" });
  expect((await owner.auth.updateUser({ password: `New-${rnd()}-1A` })).error).toBeNull();
  expect((await thief.auth.refreshSession()).data.session).toBeNull();
  expect((await thief.auth.getUser()).data.user).toBeNull();
  expect((await anon().auth.signInWithPassword({ email: u.email, password: PASSWORD })).data.session).toBeNull();
  await service.auth.admin.deleteUser(u.id);
});

it("sign-in gives the same answer for a wrong password and an unknown email", async () => {
  const u = await account();
  const wrong = await anon().auth.signInWithPassword({ email: u.email, password: "nope-nope-1" });
  const unknown = await anon().auth.signInWithPassword({ email: `${rnd()}@example.com`, password: "nope-nope-1" });
  expect([wrong.error?.status, wrong.error?.message]).toEqual([unknown.error?.status, unknown.error?.message]);
  await service.auth.admin.deleteUser(u.id);
});
