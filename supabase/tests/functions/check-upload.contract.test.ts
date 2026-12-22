import { call, describeStack, dropUsers, service, standardContract, user, SERVICE_KEY, type TestUser } from "./contract";

jest.setTimeout(90_000);

/**
 * B4 · Every upload is checked by its bytes (database trigger → check-upload).
 * A refused file is removed and its owner told why; a clean one is marked so
 * the CV functions may use it.
 */
const PDF_OK = "%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF";
const PDF_JS = "%PDF-1.7\n1 0 obj\n<< /Type /Catalog /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>\nendobj\n%%EOF";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);

async function verdictFor(bucket: string, name: string, timeoutMs = 30_000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const { data } = await service.from("upload_checks").select("verdict, reason").eq("bucket", bucket).eq("name", name).maybeSingle();
    if (data) return data;
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

async function exists(bucket: string, name: string) {
  const folder = name.slice(0, name.lastIndexOf("/"));
  const { data } = await service.storage.from(bucket).list(folder);
  return (data ?? []).some((o) => `${folder}/${o.name}` === name);
}

describeStack("check-upload", () => {
  standardContract("check-upload", "service");

  let seeker: TestUser;
  beforeAll(async () => { seeker = await user("job_seeker"); });
  afterAll(() => dropUsers(seeker));

  test("bucket and name are required", async () => {
    expect((await call("check-upload", { token: SERVICE_KEY, body: {} })).status).toBe(400);
  });

  test("a plain PDF CV is marked clean and stays", async () => {
    const name = `${seeker.id}/cv.pdf`;
    const { error } = await seeker.client.storage.from("cvs").upload(name, Buffer.from(PDF_OK), { contentType: "application/pdf", upsert: true });
    expect(error).toBeNull();
    expect(await verdictFor("cvs", name)).toEqual({ verdict: "clean", reason: null });
    expect(await exists("cvs", name)).toBe(true);
  });

  test("a PDF with a script is removed and its owner is told why", async () => {
    const name = `${seeker.id}/cv.pdf`;
    const { error } = await seeker.client.storage.from("cvs").upload(name, Buffer.from(PDF_JS), { contentType: "application/pdf", upsert: true });
    expect(error).toBeNull();
    // The replaced file is a new version: it gets its own verdict.
    const until = Date.now() + 30_000;
    let rejected = null;
    while (Date.now() < until && !rejected) {
      const { data } = await service.from("upload_checks").select("verdict, reason").eq("name", name).eq("verdict", "rejected").maybeSingle();
      rejected = data;
      if (!rejected) await new Promise((r) => setTimeout(r, 500));
    }
    expect(rejected).toEqual({ verdict: "rejected", reason: "active_content" });
    expect(await exists("cvs", name)).toBe(false);
    const { data: note } = await service.from("notifications").select("title, body").eq("user_id", seeker.id).eq("type", "upload_rejected").maybeSingle();
    expect(note?.title).toBe("Your CV was not saved");
    expect(note?.body).toMatch(/scripts/);
    // The seeker can see the verdict on their own file.
    const { data: own } = await seeker.client.from("upload_checks").select("reason").eq("name", name).eq("verdict", "rejected");
    expect(own).toEqual([{ reason: "active_content" }]);
  });

  test("a web page disguised as a profile picture is removed", async () => {
    const name = `${seeker.id}/avatar.jpg`;
    const { error } = await seeker.client.storage.from("avatars").upload(name, Buffer.from("<html><script>alert(1)</script>"), { contentType: "image/jpeg", upsert: true });
    expect(error).toBeNull();
    expect(await verdictFor("avatars", name)).toEqual({ verdict: "rejected", reason: "not_image" });
    expect(await exists("avatars", name)).toBe(false);
  });

  test("a real picture passes", async () => {
    const name = `${seeker.id}/real.jpg`;
    const { error } = await seeker.client.storage.from("avatars").upload(name, JPEG, { contentType: "image/jpeg", upsert: true });
    expect(error).toBeNull();
    expect(await verdictFor("avatars", name)).toEqual({ verdict: "clean", reason: null });
  });

  test("picture buckets refuse other file types outright", async () => {
    const { error } = await seeker.client.storage.from("avatars").upload(`${seeker.id}/page.html`, Buffer.from("<html>"), { contentType: "text/html" });
    expect(error).not.toBeNull();
  });

  test("app users can't read other people's verdicts or write any", async () => {
    const other = await user("job_seeker");
    try {
      const { data } = await other.client.from("upload_checks").select("name").eq("owner_id", seeker.id);
      expect(data).toEqual([]);
      const { error } = await other.client.from("upload_checks").insert({ bucket: "cvs", name: "x", verdict: "clean" });
      expect(error).not.toBeNull();
      expect((await other.client.rpc("record_upload_check", { p_bucket: "cvs", p_name: "x", p_version: "", p_owner: other.id, p_verdict: "clean", p_reason: null, p_detail: null, p_message: null })).error).not.toBeNull();
    } finally {
      await dropUsers(other);
    }
  });
});
