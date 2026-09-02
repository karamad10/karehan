"use server";
import { revalidatePath } from "next/cache";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@talentsouq/shared";
import { requireEmployer, requirePermission } from "@/lib/requireEmployer";
import { supabaseServer } from "@/lib/supabaseServer";
import { payload } from "@/lib/writePayload";

export async function setApplicationStatus(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "applications.update");

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as ApplicationStatus;
  if (!id || !APPLICATION_STATUSES.includes(status)) return;

  // RLS ("employer updates applicant status") is the real boundary here: an id
  // belonging to another company's job simply matches no row.
  const supabase = await supabaseServer();
  await supabase.from("applications").update(payload<"applications">({ status })).eq("id", id);

  revalidatePath("/employer/people");
  revalidatePath("/employer");
}
