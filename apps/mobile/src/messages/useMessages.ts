import { useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
let nextMessagesChannelId = 0;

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
  /** The other participant's profile id: who a report or block is about. */
  otherId: string;
  otherName: string;
  /** True when `otherName` is a placeholder ("Applicant"), which is a translation key; a real name never is. */
  otherNameIsFallback?: boolean;
  /** User data (a seeker's headline). Shown as-is. */
  subtitle?: string | null;
  /** A fixed phrase ("Hiring team"), used when there is no `subtitle`. A translation key. */
  subtitleKey?: string | null;
  jobTitle?: string | null;
  postPreview?: string | null;
  lastBody?: string;
  lastAt: string;
  lastSenderId?: string | null;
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
  const seekerName = row.job_seeker_profiles?.profiles?.full_name ?? null;
  const companyName = row.employer_profiles?.company_name ?? null;
  const participantName = other?.full_name ?? null;
  const postAuthorName = row.posts?.author_name ?? null;
  const fallback = row.job_id && otherId === row.employer_id
      ? "Employer"
      : row.job_id && otherId === row.seeker_id
        ? "Applicant"
      : row.post_id && row.posts && otherId === row.posts.author_id
        ? fallbackName(row.posts?.author_role)
        : fallbackName(other?.role);
  const otherName = row.job_id && otherId === row.employer_id
      ? companyName
      : row.job_id && otherId === row.seeker_id
        ? seekerName
      : row.post_id && row.posts && otherId === row.posts.author_id
        ? postAuthorName
        : participantName;
  return {
    id: row.id,
    otherId,
    otherName: otherName ?? fallback,
    otherNameIsFallback: !otherName,
    subtitle: row.job_id && viewerRole === "employer" ? row.job_seeker_profiles?.headline : null,
    subtitleKey: row.job_id
      ? viewerRole === "employer" ? null : "Hiring team"
      : row.post_id
        ? "Post author"
        : "Direct message",
    jobTitle: row.jobs?.title,
    postPreview: row.posts?.body,
    lastBody: last?.body,
    lastAt: last?.created_at ?? row.updated_at,
    lastSenderId: last?.sender_id ?? null,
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
      return ((data ?? []) as unknown as ThreadRow[])
        // A thread with no messages is not a conversation. Tapping "Message"
        // used to create the thread up front, so merely *looking* at someone's
        // post put an empty conversation in both inboxes permanently, with
        // nothing in it to read or reply to. Threads are now created on the
        // first send (see `ThreadScreen`); this also hides the empty ones that
        // the old behaviour already left behind.
        .filter((row) => (row.messages ?? []).length > 0)
        .map((row) => mapThread(row, userId, role));
    },
  });
}

/**
 * App-wide live updates for messaging. Subscribe once inside each authed area
 * (the tab layouts) so the inbox, the open conversation, and the unread badge
 * all stay current. Requires `public.messages` to be in the `supabase_realtime`
 * publication — see the messages_realtime migration.
 */
export function useMessagesRealtime() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const channelId = ++nextMessagesChannelId;
    const channel = supabase
      .channel(`messages:${userId}:${channelId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const threadId = (payload.new as { thread_id?: string })?.thread_id;
        qc.invalidateQueries({ queryKey: ["message-threads"] });
        if (threadId) qc.invalidateQueries({ queryKey: ["message-thread", threadId] });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "message_threads" }, () => {
        qc.invalidateQueries({ queryKey: ["message-threads"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, qc]);
}

type ThreadMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  profiles?: { full_name?: string | null; avatar_url?: string | null } | null;
};

export function useMessageThread(threadId?: string) {
  const { userId, role } = useAuth();
  const qc = useQueryClient();
  const queryKey = ["message-thread", threadId, role] as const;
  const query = useQuery({
    queryKey,
    enabled: !!threadId,
    // Safety net so an open conversation stays live even before the realtime
    // publication is enabled; cheap because it only runs while a thread is open.
    refetchInterval: 10000,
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
        messages: (messagesResult.data ?? []) as unknown as ThreadMessage[],
      };
    },
  });

  /**
   * `to` overrides the hook's thread id. `ThreadScreen` creates the thread on
   * the first send, so the id it needs to post to does not exist yet when this
   * hook was called and is not in `threadId` at call time.
   */
  async function send(body: string, to?: string) {
    const target = to ?? threadId;
    if (!target || !userId) return;
    const trimmed = body.trim();
    if (!trimmed) return;
    const key = ["message-thread", target, role] as const;

    // Optimistically append so the bubble appears instantly; reconciled by the
    // realtime/refetch that follows. Snapshot for rollback on failure.
    const previous = qc.getQueryData<{ thread: InboxThread; messages: ThreadMessage[] }>(key);
    const optimistic: ThreadMessage = {
      id: `temp-${Date.now()}`,
      sender_id: userId,
      body: trimmed,
      created_at: new Date().toISOString(),
    };
    if (previous) {
      qc.setQueryData(key, { ...previous, messages: [...previous.messages, optimistic] });
    }

    const { error } = await supabase.from("messages").insert({
      thread_id: target,
      sender_id: userId,
      body: trimmed,
    });
    if (error) {
      if (previous) qc.setQueryData(key, previous);
      throw error;
    }
    await writeThreadRead(userId, target, new Date().toISOString());
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["message-thread", target] }),
      qc.invalidateQueries({ queryKey: ["message-threads"] }),
    ]);
  }

  return { ...query, send };
}

// ---- unread tracking (server-side; synced via message_thread_reads table) ----

type ReadMap = Record<string, string>;
const readsQueryKey = ["thread-reads"] as const;

async function writeThreadRead(userId: string, threadId: string, now: string) {
  await (supabase as any).from("message_thread_reads").upsert({ user_id: userId, thread_id: threadId, last_read_at: now });
}

function useThreadReads() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: [...readsQueryKey, userId],
    enabled: !!userId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("message_thread_reads")
        .select("thread_id, last_read_at")
        .eq("user_id", userId!);
      const map: ReadMap = {};
      for (const row of (data ?? []) as { thread_id: string; last_read_at: string }[]) map[row.thread_id] = row.last_read_at;
      return map;
    },
  });

  const markRead = useCallback(
    async (threadId: string) => {
      if (!userId) return;
      const now = new Date().toISOString();
      // Optimistic update so the badge clears instantly
      qc.setQueryData<ReadMap>([...readsQueryKey, userId], (prev) => ({ ...(prev ?? {}), [threadId]: now }));
      await writeThreadRead(userId, threadId, now);
    },
    [userId, qc],
  );

  return { reads: query.data ?? {}, markRead };
}

/**
 * Is this thread's newest message from someone else, and not yet seen?
 *
 * Compares parsed instants, never the raw strings. Postgres returns
 * `2026-09-21T18:15:04.12+00:00` and `Date#toISOString()` produces
 * `2026-09-21T18:15:04.120Z` — the same moment, but lexicographically the
 * stored read marker sorts *below* the message it acknowledged (fractional
 * digits vary in length, and `Z` > `+`). A string compare therefore left
 * threads counted as unread straight after they had been opened, which is why
 * the badge kept a number the inbox could not account for.
 */
export function isThreadUnread(
  thread: Pick<InboxThread, "id" | "lastAt" | "lastSenderId">,
  viewerId: string | null,
  reads: ReadMap,
): boolean {
  if (!thread.lastSenderId || thread.lastSenderId === viewerId) return false;
  const seenAt = reads[thread.id];
  if (!seenAt) return true;
  const seen = Date.parse(seenAt);
  const last = Date.parse(thread.lastAt);
  if (Number.isNaN(seen) || Number.isNaN(last)) return true;
  return last > seen;
}

/** The ids of the threads with something unread in them. */
export function useUnreadThreadIds(): Set<string> {
  const { userId } = useAuth();
  const threads = useMessageThreads();
  const { reads } = useThreadReads();
  return new Set(
    (threads.data ?? []).filter((thread) => isThreadUnread(thread, userId, reads)).map((t) => t.id),
  );
}

/** Number of threads whose newest message is from someone else and unseen. */
export function useUnreadMessageCount() {
  return useUnreadThreadIds().size;
}

export function useMarkThreadRead() {
  const { markRead } = useThreadReads();
  return markRead;
}

/**
 * What a conversation screen was opened *about*, when no thread exists yet.
 *
 * Every "Message" button used to create the thread before navigating, which is
 * why opening one and changing your mind left a permanent empty conversation in
 * two inboxes. The button now just carries the subject here, and
 * `useResolveThread` turns it into a real thread on the first send.
 */
export type ThreadTarget =
  | { kind: "post"; id: string }
  | { kind: "application"; id: string }
  | { kind: "direct"; id: string };

export function threadTargetFromParams(params: {
  postId?: string;
  applicationId?: string;
  profileId?: string;
}): ThreadTarget | null {
  if (params.postId) return { kind: "post", id: params.postId };
  if (params.applicationId) return { kind: "application", id: params.applicationId };
  if (params.profileId) return { kind: "direct", id: params.profileId };
  return null;
}

/** Creates (or reopens) the thread a `ThreadTarget` refers to. */
export function useResolveThread() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useCallback(
    async (target: ThreadTarget): Promise<string> => {
      const call =
        target.kind === "post"
          ? supabase.rpc("get_or_create_post_message_thread", { p_post_id: target.id })
          : target.kind === "application"
            ? supabase.rpc("get_or_create_message_thread", { p_application_id: target.id })
            : (supabase as any).rpc("get_or_create_direct_message_thread", { p_user_id: target.id });
      const { data, error } = await call;
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["message-threads", userId] });
      return data as string;
    },
    [qc, userId],
  );
}
