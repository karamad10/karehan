import { call, describeStack, dropUsers, service, standardContract, user, SERVICE_KEY } from "./contract";

jest.setTimeout(60_000);

const pdf = () => new Blob(["%PDF-1.4\n%%EOF"], { type: "application/pdf" });
const put = async (path: string) => {
  const { error } = await service.storage.from("cvs").upload(path, pdf(), { contentType: "application/pdf" });
  if (error) throw error;
};
const files = async (id: string) => (await service.storage.from("cvs").list(id)).data ?? [];

/** Removes the stored files of deleted accounts, and nothing else. */
describeStack("purge-files", () => {
  standardContract("purge-files", "service");

  test("deleting an account removes its files; other people's stay", async () => {
    const [leaver, stayer] = [await user("job_seeker"), await user("job_seeker")];
    try {
      await put(`${leaver.id}/cv.pdf`);
      await put(`${stayer.id}/cv.pdf`);
      expect((await leaver.client.rpc("delete_own_account")).error).toBeNull();
      expect((await call("purge-files", { token: SERVICE_KEY })).status).toBe(200);
      expect(await files(leaver.id)).toEqual([]);
      expect(await files(stayer.id)).toHaveLength(1);
      await service.storage.from("cvs").remove([`${stayer.id}/cv.pdf`]);
    } finally {
      await dropUsers(stayer);
    }
  });

  test("the deletion triggers it without anyone calling it", async () => {
    const u = await user("job_seeker");
    await put(`${u.id}/cv.pdf`);
    expect((await u.client.rpc("delete_own_account")).error).toBeNull();
    for (let i = 0; i < 40 && (await files(u.id)).length; i++) await new Promise((r) => setTimeout(r, 500));
    expect(await files(u.id)).toEqual([]);
  });
});
