import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

type ThreadRow = {
  id: string;
  participant_a_id: string;
  participant_b_id: string;
  seeker_id?: string | null;
  employer_id?: string | null;
  job_id?: string | null;
  post_id?: string | null;
  premium_pinned: boolean;
  updated_at: string;
  jobs?: { title?: string | null } | null;
  posts?: { author_id?: string | null; author_name?: string | null; author_role?: string | null; body?: string | null } | null;
  participant_a?: { full_name?: string | null; avatar_url?: string | null; role?: string | null } | null;
  participant_b?: { full_name?: string | null; avatar_url?: string | null; role?: string | null } | null;
  job_seeker_profiles?: {
    headline?: string | null;
    profiles?: { full_name?: string | null; avatar_url?: string | null } | null;
  } | null;
  employer_profiles?: { company_name?: string | null; logo_url?: string | null } | null;
  messages?: { body: string; sender_id: string; created_at: string }[];
};

export type InboxThread = {
  id: string;
  otherName: string;
  subtitle?: string | null;
  jobTitle?: string | null;
  postPreview?: string | null;
  lastBody?: string;
  lastAt: string;
  premiumPinned: boolean;
};

const threadSelect = `
  id,
  participant_a_id,
  participant_b_id,
  seeker_id,
  employer_id,
  job_id,
  post_id,
  premium_pinned,
  updated_at,
  jobs(title),
  posts(author_id, author_name, author_role, body),
  participant_a:profiles!message_threads_participant_a_id_fkey(full_name, avatar_url, role),
  participant_b:profiles!message_threads_participant_b_id_fkey(full_name, avatar_url, role),
  job_seeker_profiles(headline, profiles(full_name, avatar_url)),
  employer_profiles(company_name, logo_url),
  messages(body, sender_id, created_at)
`;

function newestMessage(row: ThreadRow) {
  return [...(row.messages ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

function fallbackName(role?: string | null) {
  return role === "employer" ? "Employer" : role === "admin" ? "Admin" : "Job seeker";
}

function mapThread(row: ThreadRow, viewerId: string | null, viewerRole: string | null): InboxThread {
  const last = newestMessage(row);
  const other = viewerId === row.participant_a_id ? row.participant_b : row.participant_a;
  const otherId = viewerId === row.participant_a_id ? row.participant_b_id : row.participant_a_id;
  const seekerName = row.job_seeker_profiles?.profiles?.full_name ?? "Applicant";
  const companyName = row.employer_profiles?.company_name ?? "Employer";
  const participantName = other?.full_name ?? fallbackName(other?.role);
  const postAuthorName = row.posts?.author_name ?? fallbackName(row.posts?.author_role);
  const otherName = row.job_id && otherId === row.employer_id
      ? companyName
      : row.job_id && otherId === row.seeker_id
        ? seekerName
      : row.post_id && row.posts && otherId === row.posts.author_id
        ? postAuthorName
        : participantName;
  return {
    id: row.id,
    otherName,
    subtitle: row.job_id
      ? viewerRole === "employer" ? row.job_seeker_profiles?.headline : "Hiring team"
      : "Post author",
    jobTitle: row.jobs?.title,
    postPreview: row.posts?.body,
    lastBody: last?.body,
    lastAt: last?.created_at ?? row.updated_at,
    premiumPinned: row.premium_pinned,
  };
}

export function useMessageThreads() {
  const { userId, role } = useAuth();
  return useQuery({
    queryKey: ["message-threads", userId, role],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_threads")
        .select(threadSelect)
        .order("premium_pinned", { ascending: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as unknown as ThreadRow[]).map((row) => mapThread(row, userId, role));
    },
  });
}

export function useMessageThread(threadId?: string) {
  const { userId, role } = useAuth();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["message-thread", threadId, role],
    enabled: !!threadId,
    queryFn: async () => {
      const [threadResult, messagesResult] = await Promise.all([
        supabase.from("message_threads").select(threadSelect).eq("id", threadId!).single(),
        supabase
          .from("messages")
          .select("id, sender_id, body, created_at, profiles(full_name, avatar_url)")
          .eq("thread_id", threadId!)
          .order("created_at", { ascending: true }),
      ]);
      if (threadResult.error) throw threadResult.error;
      if (messagesResult.error) throw messagesResult.error;
      return {
        thread: mapThread(threadResult.data as unknown as ThreadRow, userId, role),
        messages: (messagesResult.data ?? []) as unknown as {
          id: string;
          sender_id: string;
          body: string;
          created_at: string;
          profiles?: { full_name?: string | null; avatar_url?: string | null } | null;
        }[],
      };
    },
  });

  async function send(body: string) {
    if (!threadId || !userId) return;
    const trimmed = body.trim();
    if (!trimmed) return;
    const { error } = await supabase.from("messages").insert({
      thread_id: threadId,
      sender_id: userId,
      body: trimmed,
    });
    if (error) throw error;
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["message-thread", threadId] }),
      qc.invalidateQueries({ queryKey: ["message-threads", userId] }),
    ]);
  }

  return { ...query, send };
}

export function useStartMessageThread() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  async function start(applicationId: string) {
    const { data, error } = await supabase.rpc("get_or_create_message_thread", {
      p_application_id: applicationId,
    });
    if (error) throw error;
    await qc.invalidateQueries({ queryKey: ["message-threads", userId] });
    return data;
  }
  return { start };
}

export function useStartPostMessageThread() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  async function start(postId: string) {
    const { data, error } = await supabase.rpc("get_or_create_post_message_thread", {
      p_post_id: postId,
    });
    if (error) throw error;
    await qc.invalidateQueries({ queryKey: ["message-threads", userId] });
    return data;
  }
  return { start };
}
