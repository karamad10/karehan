import type { LanguageLevel } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";

// --- Languages (fixed reference set; join table is owner-writable) -----------
export async function fetchLanguages() {
  const { data } = await supabase.from("languages").select("id,name").order("name");
  return data ?? [];
}

export async function setSeekerLanguage(uid: string, languageId: string, level: LanguageLevel) {
  const { error } = await supabase
    .from("job_seeker_languages")
    .upsert({ profile_id: uid, language_id: languageId, level }, { onConflict: "profile_id,language_id" });
  if (error) throw error;
}

export async function removeSeekerLanguage(uid: string, languageId: string) {
  await supabase.from("job_seeker_languages").delete().eq("profile_id", uid).eq("language_id", languageId);
}

// --- Certifications (find-or-create via RPC, mirrors skills) -----------------
export async function searchCertifications(term: string) {
  const { data } = await supabase
    .from("certifications")
    .select("id,name")
    .ilike("name", `%${term}%`)
    .eq("is_custom", false)
    .limit(20);
  return data ?? [];
}

export async function addCertification(name: string) {
  const { error } = await supabase.rpc("add_or_link_certification", { p_name: name });
  if (error) throw error;
}

export async function removeCertification(uid: string, certificationId: string) {
  await supabase
    .from("job_seeker_certifications")
    .delete()
    .eq("profile_id", uid)
    .eq("certification_id", certificationId);
}
