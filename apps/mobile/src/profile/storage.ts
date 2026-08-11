import RNBlobUtil from "react-native-blob-util";
import { supabase } from "../lib/supabase";

// CV constraints — enforced here on the client AND on the `cvs` bucket
// server-side (see migration 20260811..._cv_bucket_limits).
export const MAX_CV_BYTES = 10 * 1024 * 1024; // 10 MB
export const CV_MIME = "application/pdf";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export type UploadProgress = (fraction: number) => void;

export function abortError(): Error {
  const e = new Error("Aborted");
  e.name = "AbortError";
  return e;
}

// Streamed CV upload with real byte-level progress. Supabase's storage.upload()
// buffers the whole file and emits no progress events (why the old UI sat at
// 0.00%), so we POST the file straight to the Storage REST endpoint via
// react-native-blob-util, which streams it from disk (RNBlobUtil.wrap) and
// reports uploadProgress. RLS is unchanged: we send the user's access token, so
// the "own cvs" storage policy still gates the write. Times out (default 60s)
// and is cancellable via an AbortSignal.
export async function uploadCvWithProgress(
  uid: string,
  uri: string,
  opts: { onProgress?: UploadProgress; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<string> {
  const { onProgress, signal, timeoutMs = 60_000 } = opts;
  const { data: sess } = await supabase.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) throw new Error("Not signed in");

  const storagePath = `${uid}/cv.pdf`;
  const localPath = decodeURIComponent(uri.replace(/^file:\/\//, ""));

  const task = RNBlobUtil.config({ timeout: timeoutMs }).fetch(
    "POST",
    `${SUPABASE_URL}/storage/v1/object/cvs/${storagePath}`,
    {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": CV_MIME,
      "cache-control": "3600",
      "x-upsert": "true",
    },
    RNBlobUtil.wrap(localPath),
  );

  if (signal) {
    if (signal.aborted) {
      task.cancel();
      throw abortError();
    }
    signal.addEventListener("abort", () => task.cancel());
  }

  task.uploadProgress({ interval: 100 }, (written, total) => {
    if (total > 0) onProgress?.(Math.min(1, written / total));
  });

  let res: Awaited<typeof task>;
  try {
    res = await task;
  } catch (e) {
    // A cancel() rejects the task with a lib-specific error; normalize it to an
    // AbortError so the caller treats it as "cancelled", not "failed".
    if (signal?.aborted) throw abortError();
    throw e;
  }
  const status = res.info().status;
  if (status < 200 || status >= 300) {
    throw new Error(`Upload failed (${status})`);
  }
  return storagePath;
}

export async function removeCv(uid: string): Promise<void> {
  const { error } = await supabase.storage.from("cvs").remove([`${uid}/cv.pdf`]);
  if (error) throw error;
}

// React Native's fetch() can't read local file:// URIs (it yields empty
// bodies), so read the file from disk and upload the raw bytes instead.
async function readFileBytes(uri: string): Promise<Uint8Array> {
  const path = decodeURIComponent(uri.replace(/^file:\/\//, ""));
  const base64 = await RNBlobUtil.fs.readFile(path, "base64");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export async function uploadPublicImage(
  bucket: "avatars" | "company-logos",
  uid: string,
  uri: string,
): Promise<string> {
  const bytes = await readFileBytes(uri);
  const path = `${uid}/photo.jpg`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, bytes, { upsert: true, contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  // Cache-buster: the path never changes, so force clients to refetch.
  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function uploadPostImage(uid: string, uri: string): Promise<string> {
  const bytes = await readFileBytes(uri);
  const path = `${uid}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from("post-images")
    .upload(path, bytes, { contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = supabase.storage.from("post-images").getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadCv(uid: string, uri: string): Promise<string> {
  const bytes = await readFileBytes(uri);
  const path = `${uid}/cv.pdf`;
  const { error } = await supabase.storage
    .from("cvs")
    .upload(path, bytes, { upsert: true, contentType: "application/pdf" });
  if (error) throw error;
  return path;
}

export async function signedCvUrl(uid: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("cvs")
    .createSignedUrl(`${uid}/cv.pdf`, 60);
  if (error) throw error;
  return data.signedUrl;
}
