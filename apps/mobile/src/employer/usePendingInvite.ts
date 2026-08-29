import { useEffect, useRef, useState } from "react";
import * as Linking from "expo-linking";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

/** Pull `token` out of an invite deep link, whether https:// or talentsouq://. */
export function inviteTokenFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const { path, queryParams } = Linking.parse(url);
    if (!path || !/(^|\/)invite$/.test(path)) return null;
    const token = queryParams?.token;
    return typeof token === "string" && token.length > 0 ? token : null;
  } catch {
    return null;
  }
}

export type InviteOutcome =
  | { state: "idle" }
  | { state: "accepting" }
  | { state: "accepted"; organizationId: string }
  | { state: "failed"; message: string };

/**
 * Redeems an organization invitation from a deep link.
 *
 * The root Guard redirects by role the moment auth resolves, so a dedicated
 * /invite screen would be bounced before it could run. Instead the token is
 * captured from the opening URL and redeemed as soon as a session exists —
 * whatever screen the user lands on. A seeker invited as a recruiter is
 * therefore still added to the organization.
 */
export function usePendingInvite() {
  const { status } = useAuth();
  const qc = useQueryClient();
  const [token, setToken] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<InviteOutcome>({ state: "idle" });
  // A token must only be redeemed once; the RPC is single-use and a second
  // call would surface a spurious "already used" error to the invitee.
  const redeemed = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Linking.getInitialURL().then((url) => {
      if (cancelled) return;
      const t = inviteTokenFromUrl(url);
      if (t) setToken(t);
    });
    const sub = Linking.addEventListener("url", ({ url }) => {
      const t = inviteTokenFromUrl(url);
      if (t) setToken(t);
    });
    return () => { cancelled = true; sub.remove(); };
  }, []);

  useEffect(() => {
    if (!token || status !== "signedIn" || redeemed.current === token) return;
    redeemed.current = token;
    setOutcome({ state: "accepting" });
    supabase
      .rpc("accept_organization_invite", { p_token: token })
      .then(({ data, error }) => {
        if (error) {
          setOutcome({ state: "failed", message: error.message });
          return;
        }
        setOutcome({ state: "accepted", organizationId: data as string });
        // The caller's org membership just changed; everything keyed to it is stale.
        qc.invalidateQueries();
      });
  }, [token, status, qc]);

  return { outcome, clear: () => { setToken(null); setOutcome({ state: "idle" }); } };
}
