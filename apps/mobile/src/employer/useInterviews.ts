import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { useOrganization } from "./useOrganization";

export type InterviewMode = "video" | "phone" | "on_site";
export type InterviewStatus = "scheduled" | "completed" | "canceled" | "no_show";

/** Display labels; translation keys. The raw status is never shown. */
export const INTERVIEW_STATUS_LABELS: Record<InterviewStatus, string> = {
  scheduled: "Scheduled",
  completed: "Completed",
  canceled: "Canceled",
  no_show: "No show",
};

export type Interview = {
  id: string;
  application_id: string;
  scheduled_at: string;
  duration_minutes: number;
  mode: InterviewMode;
  location: string | null;
  meeting_url: string | null;
  status: InterviewStatus;
  notes: string | null;
  /** Denormalized for the list row: the role being interviewed for. */
  job_title: string | null;
  candidate_name: string | null;
};

export function startOfDay(d = new Date()): Date {
  const x = new Date(d); x.setHours(0, 0, 0, 0); return x;
}
export function addDays(d: Date, n: number): Date {
  const x = new Date(d); x.setDate(x.getDate() + n); return x;
}

/**
 * Interview Center (spec Section 5, `GET /interviews?date=today`).
 *
 * `from`/`to` bound the window; the default is today only. Ordered by time
 * ascending, which the spec requires for "Today's Interviews".
 */
export function useInterviews(range?: { from?: Date; to?: Date }) {
  // `set_interview_employer` stamps the owning ORGANISATION on insert, so the
  // read filter has to match it — filtering by auth.uid() hid every interview
  // booked by anyone who was not the founding owner.
  const { organizationId } = useOrganization();
  const uid = organizationId ?? undefined;
  const from = range?.from ?? startOfDay();
  const to = range?.to ?? addDays(startOfDay(), 1);
  const key = [from.toISOString(), to.toISOString()];
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["employer-interviews", uid, ...key],
    enabled: !!uid,
    queryFn: async (): Promise<Interview[]> => {
      const { data, error } = await supabase
        .from("interviews")
        .select(
          "id, application_id, scheduled_at, duration_minutes, mode, location, meeting_url, status, notes, " +
            "applications(jobs(title), job_seeker_profiles(profiles(full_name)))",
        )
        .eq("employer_id", uid!)
        .gte("scheduled_at", from.toISOString())
        .lt("scheduled_at", to.toISOString())
        .order("scheduled_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r: any) => ({
        id: r.id,
        application_id: r.application_id,
        scheduled_at: r.scheduled_at,
        duration_minutes: r.duration_minutes,
        mode: r.mode,
        location: r.location,
        meeting_url: r.meeting_url,
        status: r.status,
        notes: r.notes,
        job_title: r.applications?.jobs?.title ?? null,
        candidate_name: r.applications?.job_seeker_profiles?.profiles?.full_name ?? null,
      }));
    },
  });

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["employer-interviews", uid], exact: false });

  async function schedule(input: {
    application_id: string;
    scheduled_at: string;
    duration_minutes?: number;
    mode?: InterviewMode;
    location?: string | null;
    meeting_url?: string | null;
    notes?: string | null;
  }) {
    if (!uid) throw new Error("You must belong to a company to schedule an interview.");
    // employer_id is overwritten server-side by set_interview_employer(); sent
    // here only to satisfy the NOT NULL column.
    const { error } = await supabase.from("interviews").insert({ ...input, employer_id: uid });
    if (error) throw error;
    invalidate();
  }

  async function setStatus(id: string, status: InterviewStatus) {
    const { error } = await supabase.from("interviews").update({ status }).eq("id", id);
    if (error) throw error;
    invalidate();
  }

  async function reschedule(id: string, scheduled_at: string) {
    const { error } = await supabase.from("interviews").update({ scheduled_at }).eq("id", id);
    if (error) throw error;
    invalidate();
  }

  return { ...query, invalidate, schedule, setStatus, reschedule };
}

/** Count of scheduled interviews in the next 7 days — the dashboard stat tile. */
export function useInterviewsThisWeek() {
  const from = startOfDay();
  const to = addDays(from, 7);
  const q = useInterviews({ from, to });
  const count = (q.data ?? []).filter((i) => i.status === "scheduled").length;
  return { ...q, count };
}

export type InterviewFeedback = {
  rating: number | null;
  recommendation: "strong_yes" | "yes" | "no" | "strong_no" | null;
  strengths: string | null;
  concerns: string | null;
  body: string | null;
};

const EMPTY_FEEDBACK: InterviewFeedback = {
  rating: null, recommendation: null, strengths: null, concerns: null, body: null,
};

/**
 * Candidate evaluation form (spec Section 5).
 *
 * Feedback lives in its own table because seekers can read `interviews` — an
 * evaluation must never be visible to the person being evaluated.
 */
export function useInterviewFeedback(interviewId?: string) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const key = ["interview-feedback", interviewId];

  const query = useQuery({
    queryKey: key,
    enabled: !!interviewId,
    queryFn: async (): Promise<InterviewFeedback> => {
      const { data, error } = await supabase
        .from("interview_feedback")
        .select("rating, recommendation, strengths, concerns, body")
        .eq("interview_id", interviewId!)
        .maybeSingle();
      if (error) throw error;
      return (data as InterviewFeedback) ?? EMPTY_FEEDBACK;
    },
  });

  async function save(feedback: InterviewFeedback) {
    if (!interviewId) throw new Error("No interview.");
    if (!userId) throw new Error("You must be signed in.");
    const { error } = await supabase
      .from("interview_feedback")
      .upsert({ interview_id: interviewId, employer_id: userId, ...feedback },
              { onConflict: "interview_id" });
    if (error) throw error;
    qc.invalidateQueries({ queryKey: key });
  }

  return { ...query, feedback: query.data ?? EMPTY_FEEDBACK, save };
}
