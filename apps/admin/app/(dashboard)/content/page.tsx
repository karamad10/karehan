import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createCategory, renameCategory, deleteCategory, promoteSkill, deleteSkill } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";

type CatRow = { id: string; name: string };
type SkillRow = { id: string; name: string };

export default async function ContentPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  const { data: catsRaw } = await db.from("job_categories").select("id, name").order("name");
  const { data: customSkillsRaw } = await db.from("skills").select("id, name").eq("is_custom", true).order("created_at", { ascending: false });

  const cats = (catsRaw ?? []) as CatRow[];
  const customSkills = (customSkillsRaw ?? []) as SkillRow[];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Content</h1>

      <section className="bg-surface border border-line rounded-2xl p-4">
        <h3 className="font-bold mb-3">Job categories</h3>
        <form action={createCategory} className="flex gap-2 mb-3">
          <input name="name" placeholder="New category" className="border border-line rounded-lg px-3 py-1.5 text-sm" />
          <button className="bg-indigo text-white rounded-lg px-3 py-1.5 text-sm">Add</button>
        </form>
        <ul className="space-y-1.5">
          {cats.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <form action={renameCategory} className="flex gap-2 flex-1">
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} className="border border-line rounded-lg px-2 py-1 text-sm flex-1" />
                <button className="text-indigo text-xs font-semibold">Save</button>
              </form>
              <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="name" value={c.name} /><button className="text-danger text-xs font-semibold">Delete</button></form>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-surface border border-line rounded-2xl p-4">
        <h3 className="font-bold mb-3">Custom skills awaiting review</h3>
        {customSkills.length === 0 ? <p className="text-sm text-muted">No custom skills.</p> : null}
        <ul className="space-y-1.5">
          {customSkills.map((s) => (
            <li key={s.id} className="flex items-center justify-between">
              <span className="text-sm">{s.name}</span>
              <span className="space-x-3">
                <form action={promoteSkill} className="inline"><input type="hidden" name="id" value={s.id} /><button className="text-indigo text-xs font-semibold">Promote</button></form>
                <form action={deleteSkill} className="inline"><input type="hidden" name="id" value={s.id} /><button className="text-danger text-xs font-semibold">Delete</button></form>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
