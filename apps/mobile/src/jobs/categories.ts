import { supabase } from "../lib/supabase";

export async function fetchCategories(): Promise<string[]> {
  const { data } = await supabase.from("job_categories").select("name").order("name");
  return (data ?? []).map((c) => c.name);
}
