"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function setUserStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status")); // "active" | "suspended"
  if (status !== "active" && status !== "suspended") return;
  await supabaseAdmin().from("profiles").update({ status }).eq("id", id);
  revalidatePath("/users");
  revalidatePath("/");
}
