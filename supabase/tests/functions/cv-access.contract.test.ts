import { call, describeStack, dropUsers, mock, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(60_000);

/** Gives an employer a short-lived link to a candidate's CV, only when they may see that candidate. */
describeStack("cv-access", () => {
  standardContract("cv-access", "user");

  let employer: TestUser;
  beforeAll(async () => { employer = await user("employer"); });
  afterAll(() => dropUsers(employer));

  test("no candidate is a 400", async () => {
    expect((await call("cv-access", { token: employer.token, body: {} })).status).toBe(400);
  });

  test("a candidate that doesn't exist is a 404 or 403, never a link", async () => {
    const res = await call("cv-access", { token: employer.token, body: { seekerId: "00000000-0000-4000-8000-000000000000" } });
    expect([403, 404]).toContain(res.status);
    expect(res.body?.url).toBeUndefined();
  });
});
