import "server-only";
import { cache } from "react";
import { supabaseAdmin } from "./supabaseAdmin";

export type Attention = {
  openReports: number;
  /** When the oldest open report came in: reports must be handled within 24 hours. */
  oldestReportAt: string | null;
  /** How many hours the oldest open report has waited (0 when none). */
  oldestReportHours: number;
  skillsToReview: number;
  hiddenJobs: number;
  /** Jobs that set or mention a protected criterion and no admin has looked at yet (B5, Q6). */
  criteriaToReview: number;
  maintenanceOn: boolean;
};

/**
 * Everything waiting on a person, counted once per request and shared by the
 * menu badges and the Home page's to-do list so they always agree.
 */
export const getAttention = cache(async (): Promise<Attention> => {
  const db = supabaseAdmin();
  const [reports, oldest, skills, hidden, criteria, maintenance] = await Promise.all([
    db.from("content_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    db.from("content_reports").select("created_at").eq("status", "open").order("created_at", { ascending: true }).limit(1).maybeSingle(),
    db.from("skills").select("id", { count: "exact", head: true }).eq("is_custom", true),
    db.from("jobs").select("id", { count: "exact", head: true }).eq("hidden_by_admin", true),
    db.from("jobs").select("id", { count: "exact", head: true }).not("criteria_flags", "eq", "{}").is("criteria_reviewed_at", null),
    db.from("app_settings").select("value").eq("key", "maintenance").maybeSingle(),
  ]);
  const oldestAt = (oldest.data as { created_at: string } | null)?.created_at ?? null;
  return {
    openReports: reports.count ?? 0,
    oldestReportAt: oldestAt,
    oldestReportHours: oldestAt ? (Date.now() - new Date(oldestAt).getTime()) / 36e5 : 0,
    skillsToReview: skills.count ?? 0,
    hiddenJobs: hidden.count ?? 0,
    criteriaToReview: criteria.count ?? 0,
    maintenanceOn: (maintenance.data?.value as { enabled?: unknown } | null)?.enabled === true,
  };
});

/** "3 hours ago", "2 days ago" — plain words for how long something has waited. */
export function waitedFor(iso: string, now = Date.now()): string {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"}`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.round(hours / 24);
  return `${days} days`;
}
