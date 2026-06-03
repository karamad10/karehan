import { supabase } from "../lib/supabase";

export async function uploadPublicImage(
  bucket: "avatars" | "company-logos",
  uid: string,
  uri: string,
): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.arrayBuffer();
  const path = `${uid}/photo.jpg`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { upsert: true, contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadCv(uid: string, uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.arrayBuffer();
  const path = `${uid}/cv.pdf`;
  const { error } = await supabase.storage
    .from("cvs")
    .upload(path, blob, { upsert: true, contentType: "application/pdf" });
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
