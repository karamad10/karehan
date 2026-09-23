import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import {
  allowedActions, visibleActions, type CommandAction, type CommandContext,
} from "./commandCenterActions";
import { useAuth } from "../auth/useAuth";
import { useOrganization } from "./useOrganization";
import { useSubscription } from "../billing/useSubscription";

const storageKey = "talentsouq.commandCenter.hidden";

/**
 * Which tiles this person has hidden.
 *
 * Kept on the device, not in the database: it is a layout preference, it must
 * survive being offline, and writing it to `employer_profiles` would make one
 * member of a four-seat team decide what the other three see.
 *
 * Every read and write is wrapped — a keychain read can fail on a restored
 * device, and a Command center that refuses to render because a preference did
 * not load is worse than one showing every tile.
 */
export function useHiddenCommands() {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    SecureStore.getItemAsync(storageKey)
      .then((stored) => {
        if (!alive) return;
        if (stored) {
          try {
            const parsed: unknown = JSON.parse(stored);
            if (Array.isArray(parsed)) setHidden(new Set(parsed.filter((id): id is string => typeof id === "string")));
          } catch {
            // Corrupt value: start clean rather than trap the user in it.
          }
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
    return () => { alive = false; };
  }, []);

  const persist = useCallback((next: Set<string>) => {
    setHidden(next);
    void SecureStore.setItemAsync(storageKey, JSON.stringify([...next])).catch(() => {});
  }, []);

  const toggle = useCallback(
    (id: string) => {
      setHidden((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        void SecureStore.setItemAsync(storageKey, JSON.stringify([...next])).catch(() => {});
        return next;
      });
    },
    [],
  );

  const reset = useCallback(() => persist(new Set()), [persist]);

  return { hidden, loaded, toggle, reset };
}

/** The account's capabilities, as the catalogue's gating rules expect them. */
export function useCommandContext(): CommandContext {
  const { allows } = useOrganization();
  const { canPostJobs, plan } = useSubscription();
  return {
    canPostJobs,
    isPremium: plan === "premium",
    canManageMembers: allows("org.manage_members"),
    canManageBilling: allows("org.manage_billing"),
  };
}

export type CommandCenterState = {
  /** Everything this account may reach — what edit mode lists. */
  all: CommandAction[];
  /** What the grid shows normally. */
  visible: CommandAction[];
  hidden: Set<string>;
  loaded: boolean;
  toggle: (id: string) => void;
  reset: () => void;
  /** Params the catalogue cannot know at build time. */
  paramsFor: (action: CommandAction) => Record<string, string> | undefined;
};

export function useCommandCenter(): CommandCenterState {
  const context = useCommandContext();
  const { hidden, loaded, toggle, reset } = useHiddenCommands();
  const { userId } = useAuth();

  return {
    all: allowedActions(context),
    visible: visibleActions(context, hidden),
    hidden,
    loaded,
    toggle,
    reset,
    // The followers list is addressed by whose list it is, and the catalogue is
    // a static module with no session in it.
    paramsFor: (action) =>
      action.id === "followers" && userId
        ? { ...action.params, id: userId }
        : action.params,
  };
}
