import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createCategory, renameCategory, deleteCategory, promoteSkill, deleteSkill } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, KpiCard, PageHeader, Panel } from "@/components/ui";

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
    <div className="space-y-5">
      <PageHeader
        eyebrow="Marketplace content"
        title="Content"
        description="Control job categories and review custom skills before they become standard taxonomy."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Categories" value={cats.length.toLocaleString()} sub="Job taxonomy" />
        <KpiCard label="Custom skills" value={customSkills.length.toLocaleString()} sub="Awaiting review" tone={customSkills.length > 0 ? "ochre" : "default"} />
        <KpiCard label="Content queues" value={(cats.length + customSkills.length).toLocaleString()} sub="Visible controls" />
        <KpiCard label="Review load" value={customSkills.length === 0 ? "Clear" : "Open"} sub={customSkills.length === 0 ? "No pending skills" : `${customSkills.length} pending`} tone={customSkills.length === 0 ? "emerald" : "ochre"} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
      <Panel title="Job categories" eyebrow={`${cats.length} total`}>
        <form action={createCategory} className="mb-4 grid gap-2 sm:grid-cols-[minmax(240px,1fr)_auto]">
          <input name="name" placeholder="New category" className="field" />
          <button className="btn-primary">Add</button>
        </form>
        {cats.length === 0 ? <EmptyState title="No categories yet" /> : null}
        <ul className="space-y-2">
          {cats.map((c) => (
            <li key={c.id} className="grid gap-2 rounded-lg border border-line bg-paper/35 p-2 sm:grid-cols-[minmax(180px,1fr)_auto_auto]">
              <form id={`rename-${c.id}`} action={renameCategory} className="contents">
                <input type="hidden" name="id" value={c.id} />
                <input name="name" defaultValue={c.name} className="field py-1.5" />
              </form>
              <button form={`rename-${c.id}`} className="btn-secondary min-h-9 px-3 py-1.5 text-xs" type="submit">Save</button>
              <form id={`delete-${c.id}`} action={deleteCategory}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="name" value={c.name} />
                <button className="btn-danger" type="submit">Delete</button>
              </form>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Custom skills" eyebrow={`${customSkills.length} pending`}>
        {customSkills.length === 0 ? <EmptyState title="No custom skills awaiting review" /> : null}
        <ul className="space-y-2">
          {customSkills.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 rounded-lg border border-line bg-paper/35 p-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-medium">{s.name}</span>
              <span className="flex gap-2">
                <form action={promoteSkill}><input type="hidden" name="id" value={s.id} /><button className="btn-secondary min-h-9 px-3 py-1.5 text-xs">Promote</button></form>
                <form action={deleteSkill}><input type="hidden" name="id" value={s.id} /><button className="btn-danger">Delete</button></form>
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      </div>
    </div>
  );
}
