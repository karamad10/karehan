import { useEffect, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";

/**
 * Drops every cached query when the signed-in user changes.
 *
 * The `QueryClient` is a module-level singleton that outlives sign-out, and the
 * default options are `staleTime: 60s` + `refetchOnMount: false`. Together that
 * meant the next account to sign in on the same device was served the previous
 * account's cached feed, profile, applications and message threads — rendered
 * immediately, with no refetch for up to a minute.
 *
 * That is a data leak first and a staleness bug second. It is also why a post
 * written by one account appeared to be missing from another account's feed:
 * the second account was looking at the first account's cached pages.
 *
 * Clearing on *change* (rather than only on sign-out) also covers the case
 * where a session is swapped without an explicit sign-out — an OAuth callback
 * or a recovery link landing while another user is still signed in.
 */
export function QueryCacheBoundary({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  // Starts undefined so the first resolved user does not trigger a clear —
  // there is nothing cached yet, and clearing would cancel in-flight queries.
  const previous = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (previous.current !== undefined && previous.current !== userId) {
      qc.clear();
    }
    previous.current = userId;
  }, [userId, qc]);

  return <>{children}</>;
}
