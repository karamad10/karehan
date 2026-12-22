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

  test("a CV path in someone else's folder is never opened", async () => {
    const [owner, thief] = [await user("job_seeker"), await user("job_seeker")];
    try {
      const path = `${owner.id}/cv.pdf`;
      const up = await service.storage.from("cvs").upload(path, new Blob(["%PDF-1.4\n%%EOF"], { type: "application/pdf" }), { contentType: "application/pdf" });
      expect(up.error).toBeNull();
      await service.from("job_seeker_profiles").update({ cv_url: path }).eq("profile_id", thief.id);
      const res = await call("cv-access", { token: employer.token, body: { seekerId: thief.id } });
      expect(res.status).toBe(404);
      expect(res.body?.url).toBeUndefined();
      await service.storage.from("cvs").remove([path]);
    } finally {
      await dropUsers(owner, thief);
    }
  });
});
