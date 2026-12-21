import { createClient } from "@supabase/supabase-js";
import { ANON, SERVICE, URL, makeUser, postJob, wsOpts } from "./helpers";

/**
 * Storage buckets: who can read, upload, replace and delete files.
 *
 *  - cvs: private. Only the owner, and employers the seeker applied to, can read.
 *  - avatars, company-logos, post-images: public to read; only the owner's own
 *    folder (`<user id>/...`) can be written.
 *  - company-media: public to read; only members with branding rights upload.
 *  - downloads: public APK downloads; no client can upload.
 * A new bucket fails the first test until it's added here with its rules.
 */
jest.setTimeout(60_000);

const service = createClient(URL, SERVICE, wsOpts);
const anon = createClient(URL, ANON, wsOpts);
const pdf = new Blob(["%PDF-1.4 test"], { type: "application/pdf" });
const png = new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: "image/png" });

let seeker: Awaited<ReturnType<typeof makeUser>>;
let other: Awaited<ReturnType<typeof makeUser>>;
let hiring: Awaited<ReturnType<typeof makeUser>>;
let stranger: Awaited<ReturnType<typeof makeUser>>;
const cleanup: { bucket: string; path: string }[] = [];

beforeAll(async () => {
  [seeker, other, hiring, stranger] = await Promise.all([
    makeUser("job_seeker"),
    makeUser("job_seeker"),
    makeUser("employer"),
    makeUser("employer"),
  ]);
  const jobId = await postJob(hiring);
  const { error } = await seeker.client.from("applications").insert({ job_id: jobId, seeker_id: seeker.id });
  if (error) throw error;
});

afterAll(async () => {
  for (const { bucket, path } of cleanup) await service.storage.from(bucket).remove([path]);
  for (const u of [seeker, other, hiring, stranger]) if (u) await service.auth.admin.deleteUser(u.id);
});

async function upload(client: typeof anon, bucket: string, path: string, body: Blob, upsert = false) {
  const { error } = await client.storage.from(bucket).upload(path, body, { upsert, contentType: body.type });
  if (!error) cleanup.push({ bucket, path });
  return error;
}

test("the buckets are exactly the ones these tests cover, with the right visibility", async () => {
  const { data, error } = await service.storage.listBuckets();
  expect(error).toBeNull();
  const buckets = Object.fromEntries(data!.map((b) => [b.id, b.public]));
  expect(buckets).toEqual({
    avatars: true,
    "company-logos": true,
    "company-media": true,
    cvs: false,
    downloads: true,
    "post-images": true,
  });
});

describe("cvs (private)", () => {
  const path = () => `${seeker.id}/cv-${Date.now()}.pdf`;
  let cvPath: string;

  beforeAll(async () => {
    cvPath = path();
    expect(await upload(seeker.client, "cvs", cvPath, pdf)).toBeNull();
  });

  test("the owner can read their CV", async () => {
    const { data, error } = await seeker.client.storage.from("cvs").download(cvPath);
    expect(error).toBeNull();
    expect(data).toBeTruthy();
  });

  test("an employer the seeker applied to can read it", async () => {
    const { error } = await hiring.client.storage.from("cvs").download(cvPath);
    expect(error).toBeNull();
  });

  test("anon, another seeker and an employer they never applied to cannot", async () => {
    for (const client of [anon, other.client, stranger.client]) {
      const { data } = await client.storage.from("cvs").download(cvPath);
      expect(data).toBeNull();
    }
  });

  test("there is no public link to a CV", async () => {
    const { data } = anon.storage.from("cvs").getPublicUrl(cvPath);
    const res = await fetch(data.publicUrl);
    expect(res.ok).toBe(false);
  });

  test("nobody can upload into, replace or delete from someone else's CV folder", async () => {
    expect(await upload(other.client, "cvs", `${seeker.id}/planted.pdf`, pdf)).not.toBeNull();
    expect(await upload(other.client, "cvs", cvPath, pdf, true)).not.toBeNull();
    await other.client.storage.from("cvs").remove([cvPath]);
    const { error } = await seeker.client.storage.from("cvs").download(cvPath);
    expect(error).toBeNull(); // still there
  });

  test("only document types are accepted", async () => {
    const exe = new Blob(["MZ"], { type: "application/x-msdownload" });
    expect(await upload(seeker.client, "cvs", `${seeker.id}/virus.exe`, exe)).not.toBeNull();
  });
});

describe.each(["avatars", "company-logos", "post-images"])("%s (public, owner folder)", (bucket) => {
  let path: string;

  beforeAll(async () => {
    const owner = bucket === "company-logos" ? hiring : seeker;
    path = `${owner.id}/img-${Date.now()}.png`;
    expect(await upload(owner.client, bucket, path, png)).toBeNull();
  });

  test("anyone can read it through the public link", async () => {
    const res = await fetch(anon.storage.from(bucket).getPublicUrl(path).data.publicUrl);
    expect(res.ok).toBe(true);
  });

  test("anon cannot upload", async () => {
    expect(await upload(anon, bucket, `anon-${Date.now()}.png`, png)).not.toBeNull();
  });

  test("another user cannot upload into, replace or delete from the owner's folder", async () => {
    const owner = bucket === "company-logos" ? hiring : seeker;
    expect(await upload(other.client, bucket, `${owner.id}/planted.png`, png)).not.toBeNull();
    expect(await upload(other.client, bucket, path, png, true)).not.toBeNull();
    await other.client.storage.from(bucket).remove([path]);
    const res = await fetch(anon.storage.from(bucket).getPublicUrl(path).data.publicUrl);
    expect(res.ok).toBe(true); // still there
  });
});

describe("company-media (public, branding rights)", () => {
  test("an employer outside the company cannot upload into its folder", async () => {
    const { data: org } = await service.from("organization_members").select("organization_id").eq("user_id", hiring.id).maybeSingle();
    const folder = org?.organization_id ?? hiring.id;
    expect(await upload(stranger.client, "company-media", `${folder}/planted.png`, png)).not.toBeNull();
    expect(await upload(seeker.client, "company-media", `${folder}/planted.png`, png)).not.toBeNull();
  });
});

describe("downloads (public APKs)", () => {
  test("no signed-in user or anon can upload", async () => {
    const apk = new Blob(["PK"], { type: "application/vnd.android.package-archive" });
    expect(await upload(seeker.client, "downloads", `talentsouq-${Date.now()}.apk`, apk)).not.toBeNull();
    expect(await upload(anon, "downloads", `talentsouq-${Date.now()}.apk`, apk)).not.toBeNull();
  });
});
