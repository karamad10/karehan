import { CheckCircle2, FolderTree, Plus, Tags } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createCategory, renameCategory, deleteCategory, promoteSkill, deleteSkill } from "./actions";
import { requireAdmin } from "@/lib/requireAdmin";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

type CatRow = { id: string; name: string };
type SkillRow = { id: string; name: string };

export default async function ContentPage() {
  await requireAdmin();
  const db = supabaseAdmin();
  const [{ data: catsRaw }, { data: customSkillsRaw }] = await Promise.all([
    db.from("job_categories").select("id, name").order("name"),
    db.from("skills").select("id, name").eq("is_custom", true).order("created_at", { ascending: false }),
  ]);
  const cats = (catsRaw ?? []) as CatRow[];
  const customSkills = (customSkillsRaw ?? []) as SkillRow[];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Day to day"
        title="Skills & categories"
        description="When people type a skill that isn't on our list, it waits here. Keep the good ones so everyone can pick them, and delete typos or junk."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <section id="custom-skills">
          <Panel
            title="New skills to review"
            icon={Tags}
            description={customSkills.length ? `${customSkills.length} waiting` : "Nothing waiting"}
          >
            {customSkills.length === 0 ? (
              <EmptyState title="All reviewed" icon={CheckCircle2}>New skills people type in will appear here.</EmptyState>
            ) : (
              <ul className="divide-y divide-lineSoft">
                {customSkills.map((s) => (
                  <li key={s.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-medium">{s.name}</span>
                    <span className="flex gap-2">
                      <form action={promoteSkill}>
                        <input type="hidden" name="id" value={s.id} />
                        <SubmitButton tone="secondary" size="sm" pendingText="Keeping…" doneText={null}>Keep</SubmitButton>
                      </form>
                      <form action={deleteSkill}>
                        <input type="hidden" name="id" value={s.id} />
                        <SubmitButton tone="danger" size="sm" pendingText="Deleting…" doneText={null}>Delete</SubmitButton>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </section>

        <Panel title="Job categories" icon={FolderTree} description={`${cats.length} categories employers can choose from`}>
          <form action={createCategory} className="mb-5 flex gap-2">
            <label className="flex-1">
              <span className="sr-only">New category</span>
              <input name="name" placeholder="New category" required className="field" />
            </label>
            <SubmitButton pendingText="Adding…" doneText="Added"><Plus size={16} aria-hidden="true" /> Add</SubmitButton>
          </form>
          {cats.length === 0 ? <EmptyState title="No categories yet" /> : null}
          <ul className="flex flex-col gap-2">
            {cats.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <form id={`rename-${c.id}`} action={renameCategory} className="flex flex-1 gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <label className="flex-1">
                    <span className="sr-only">Category name</span>
                    <input name="name" defaultValue={c.name} className="field py-2" />
                  </label>
                  <SubmitButton tone="ghost" size="sm" pendingText="Saving…" doneText="Saved">Save</SubmitButton>
                </form>
                <form action={deleteCategory}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="name" value={c.name} />
                  <SubmitButton tone="ghost" size="sm" pendingText="Deleting…" doneText={null} confirm={`Delete the category “${c.name}”?`} className="text-danger">
                    Delete
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
