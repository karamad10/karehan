import RNBlobUtil from "react-native-blob-util";
import { supabase } from "../lib/supabase";
import { UserError } from "../lib/userError";

// CV constraints — enforced here on the client AND on the `cvs` bucket
// server-side (see migration 20260811..._cv_bucket_limits and
// 20260922..._cv_formats).
export const MAX_CV_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * What a CV may be.
 *
 * PDF only was the rule, and it is the wrong rule for this market: a large part
 * of the Gulf still mails Word CVs, and the picker simply refused them with
 * "Only PDF files are allowed" — a candidate with a .docx could not attach a CV
 * at all. The bucket's allowed MIME list is widened to match, so a client that
 * lies about the type still cannot store one.
 */
export const CV_FORMATS = [
  { ext: "pdf", mime: "application/pdf" },
  { ext: "doc", mime: "application/msword" },
  { ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  // LibreOffice, and the "compatible" export most online CV builders offer.
  { ext: "odt", mime: "application/vnd.oasis.opendocument.text" },
  { ext: "rtf", mime: "application/rtf" },
  { ext: "txt", mime: "text/plain" },
] as const;

export type CvExtension = (typeof CV_FORMATS)[number]["ext"];

/**
 * Types the picker accepts. `text/rtf` is here but not in CV_FORMATS because
 * iOS and Android disagree about which of the two RTF spellings they report,
 * and a CV rejected over a MIME alias is a candidate lost.
 */
export const CV_MIME_TYPES = [...CV_FORMATS.map((f) => f.mime), "text/rtf"];
/** One source for the picker, the hint and the error. */
export const CV_FORMAT_LABEL = "PDF, Word, ODT, RTF or TXT";

/** The stored extension for a picked file, or null when it is not a CV format. */
export function cvExtensionFor(name: string | undefined, mimeType: string | undefined): CvExtension | null {
  const lower = (name ?? "").toLowerCase();
  const byName = CV_FORMATS.find((f) => lower.endsWith(`.${f.ext}`));
  if (byName) return byName.ext;
  if (mimeType === "text/rtf") return "rtf";
  const byMime = CV_FORMATS.find((f) => f.mime === mimeType);
  return byMime?.ext ?? null;
}

function mimeFor(ext: CvExtension): string {
  return CV_FORMATS.find((f) => f.ext === ext)!.mime;
}

/** The legacy PDF-only name, still the path of every CV uploaded before now. */
export const LEGACY_CV_PATH = (uid: string) => `${uid}/cv.pdf`;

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
  opts: { onProgress?: UploadProgress; signal?: AbortSignal; timeoutMs?: number; ext?: CvExtension } = {},
): Promise<string> {
  const { onProgress, signal, timeoutMs = 60_000, ext = "pdf" } = opts;
  const { data: sess } = await supabase.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) throw new Error("Not signed in");

  const storagePath = `${uid}/cv.${ext}`;
  const localPath = decodeURIComponent(uri.replace(/^file:\/\//, ""));

  const task = RNBlobUtil.config({ timeout: timeoutMs }).fetch(
    "POST",
    `${SUPABASE_URL}/storage/v1/object/cvs/${storagePath}`,
    {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": mimeFor(ext),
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
    throw new UserError("Upload failed ({status})", { status });
  }
  return storagePath;
}

/**
 * Remove every CV this user could have.
 *
 * All formats, not just the one currently recorded: uploading a .docx over a
 * .pdf leaves the old file behind at a different path, and a candidate who
 * "removed" their CV would still have one sitting in storage.
 */
export async function removeCv(uid: string): Promise<void> {
  const { error } = await supabase.storage
    .from("cvs")
    .remove(CV_FORMATS.map((f) => `${uid}/cv.${f.ext}`));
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

export async function uploadCv(uid: string, uri: string, ext: CvExtension = "pdf"): Promise<string> {
  const bytes = await readFileBytes(uri);
  const path = `${uid}/cv.${ext}`;
  const { error } = await supabase.storage
    .from("cvs")
    .upload(path, bytes, { upsert: true, contentType: mimeFor(ext) });
  if (error) throw error;
  return path;
}

/**
 * A signed URL for a CV by its stored path.
 *
 * Takes the path rather than guessing `<uid>/cv.pdf`: since a CV can be a Word
 * document, the extension is only known from `job_seeker_profiles.cv_url`.
 */
export async function signedCvUrl(pathOrUid: string): Promise<string> {
  const path = pathOrUid.includes("/") ? pathOrUid : LEGACY_CV_PATH(pathOrUid);
  const { data, error } = await supabase.storage.from("cvs").createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}

/**
 * Download a CV to a temporary file for the in-app viewer. Delete it with
 * `deleteCvFile` when the viewer closes.
 *
 * Never give react-native-pdf a web address: it downloads with trustAllCerts on
 * by default, which react-native-blob-util refuses on Android, so no PDF CV ever
 * opened there (Sentry KAREHAN-2). It also kept a copy of the CV on the phone
 * for every time it was opened. Each download gets
 * its own name, so a retry can't delete the file of the attempt before it.
 */
export async function downloadCv(path: string): Promise<string> {
  const url = await signedCvUrl(path);
  const file = `${RNBlobUtil.fs.dirs.CacheDir}/cv-view-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`;
  try {
    const res = await RNBlobUtil.config({ path: file, timeout: 60_000 }).fetch("GET", url);
    const status = res.info().status;
    if (status !== 200) throw new UserError("Download failed ({status})", { status });
    return file;
  } catch (e) {
    await deleteCvFile(file);
    throw e;
  }
}

export async function deleteCvFile(file: string): Promise<void> {
  await RNBlobUtil.fs.unlink(file).catch(() => {});
}
