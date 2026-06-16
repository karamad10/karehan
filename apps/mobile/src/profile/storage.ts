import RNBlobUtil from "react-native-blob-util";
import { supabase } from "../lib/supabase";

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
