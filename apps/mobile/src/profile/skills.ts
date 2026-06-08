import { supabase } from "../lib/supabase";

export async function addSkill(name: string) {
  const { error } = await supabase.rpc("add_or_link_skill", { p_name: name });
  if (error) throw error;
}

export async function removeSkill(uid: string, skillId: string) {
  await supabase
    .from("job_seeker_skills")
    .delete()
    .eq("profile_id", uid)
    .eq("skill_id", skillId);
}

export async function searchPredefined(term: string) {
  const { data } = await supabase
    .from("skills")
    .select("id,name")
    .ilike("name", `%${term}%`)
    .eq("is_custom", false)
    .limit(20);
  return data ?? [];
}
