import type { IconName } from "../ui/Icon";

/**
 * Everything an employer can do, as data.
 *
 * A catalogue rather than JSX so the gating rules can be tested without
 * rendering, and so the Command center screen, its edit mode and any future
 * surface (a search, a shortcut widget) all read the same list.
 *
 * Deliberately excludes anything that is *about the account holder* — personal
 * profile, company details, sign-out. Those stay on the profile screen: this is
 * a control surface, not a settings page.
 */
export type CommandGroup = "hiring" | "sourcing" | "communication" | "account";

export type CommandAction = {
  /** Stable across releases — it is the key a hidden tile is remembered by. */
  id: string;
  label: string;
  icon: IconName;
  to: string;
  params?: Record<string, string>;
  group: CommandGroup;
  /** Capability the account must hold, or the tile is not offered at all. */
  requires?: "post_jobs" | "premium" | "manage_members" | "manage_billing";
  /**
   * Never hideable. The way back to the plans screen and to this screen's own
   * settings must not be something a user can lose.
   */
  permanent?: boolean;
};

export const COMMAND_GROUP_LABELS: Record<CommandGroup, string> = {
  hiring: "Hiring",
  sourcing: "Sourcing",
  communication: "Communication",
  account: "Account & billing",
};

export const COMMAND_ACTIONS: CommandAction[] = [
  // ── Hiring ───────────────────────────────────────────────────────────────
  { id: "post-job", label: "Post a job", icon: "add", to: "/(employer)/post-job", group: "hiring", requires: "post_jobs" },
  { id: "jobs", label: "My jobs", icon: "briefcase", to: "/(employer)/jobs", group: "hiring", requires: "post_jobs" },
  { id: "ats", label: "Pipeline", icon: "people", to: "/(employer)/ats", group: "hiring" },
  { id: "ats-applied", label: "New applications", icon: "doc", to: "/(employer)/ats", params: { stage: "applied" }, group: "hiring" },
  { id: "ats-screening", label: "Screening", icon: "filter", to: "/(employer)/ats", params: { stage: "screening" }, group: "hiring" },
  { id: "ats-interview", label: "Interview stage", icon: "chart", to: "/(employer)/ats", params: { stage: "interview" }, group: "hiring" },
  { id: "ats-offer", label: "Offers", icon: "verified", to: "/(employer)/ats", params: { stage: "offer" }, group: "hiring" },
  { id: "ats-hired", label: "Hired", icon: "check", to: "/(employer)/ats", params: { stage: "hired" }, group: "hiring" },
  { id: "interviews", label: "Interviews", icon: "calendar", to: "/(employer)/interviews", group: "hiring" },
  { id: "assessments", label: "Assessments", icon: "clipboard", to: "/(employer)/assessments", group: "hiring" },

  // ── Sourcing ─────────────────────────────────────────────────────────────
  { id: "find-candidates", label: "Find candidates", icon: "search", to: "/(employer)/find-candidates", group: "sourcing" },
  { id: "candidate-filters", label: "Search filters", icon: "filter", to: "/(employer)/candidate-filters", group: "sourcing" },
  { id: "folders", label: "CV folders", icon: "folder", to: "/(employer)/folders", group: "sourcing" },
  { id: "matches", label: "TalentSouq AI", icon: "ai", to: "/(employer)/matches", group: "sourcing" },
  // Premium-gated in the database and re-checked in the edge function, so a
  // tile on any other plan would only ever lead to a refusal.
  { id: "response-manager", label: "Response manager", icon: "send", to: "/(employer)/response-manager", group: "sourcing", requires: "premium" },

  // ── Communication ────────────────────────────────────────────────────────
  { id: "messages", label: "Messages", icon: "message", to: "/(employer)/messages", group: "communication" },
  { id: "notifications", label: "Notifications", icon: "bell", to: "/(employer)/notifications", group: "communication" },
  { id: "feed", label: "Community", icon: "news", to: "/(employer)/feed", group: "communication" },
  { id: "my-posts", label: "My posts", icon: "edit", to: "/(employer)/my-posts", group: "communication" },
  { id: "followers", label: "Followers", icon: "people", to: "/(employer)/follows-list", params: { kind: "followers" }, group: "communication" },

  // ── Account & billing ────────────────────────────────────────────────────
  { id: "billing", label: "Plans & billing", icon: "billing", to: "/(employer)/billing", group: "account", requires: "manage_billing", permanent: true },
  { id: "credits", label: "Credits & usage", icon: "premium", to: "/(employer)/credits", group: "account" },
  { id: "branding", label: "Employer branding", icon: "company", to: "/(employer)/branding", group: "account" },
  { id: "members", label: "Team & seats", icon: "person", to: "/(employer)/members", group: "account", requires: "manage_members" },
  { id: "notification-settings", label: "Notification settings", icon: "settings", to: "/(employer)/notification-settings", group: "account" },
  { id: "about", label: "About TalentSouq", icon: "info", to: "/(employer)/about", group: "account" },
];

export type CommandContext = {
  canPostJobs: boolean;
  isPremium: boolean;
  canManageMembers: boolean;
  canManageBilling: boolean;
};

/** The actions this account is allowed to reach at all. */
export function allowedActions(context: CommandContext, catalog = COMMAND_ACTIONS): CommandAction[] {
  return catalog.filter((action) => {
    switch (action.requires) {
      case "post_jobs": return context.canPostJobs;
      case "premium": return context.isPremium;
      case "manage_members": return context.canManageMembers;
      case "manage_billing": return context.canManageBilling;
      default: return true;
    }
  });
}

/** What the grid shows: allowed, less whatever the user has hidden. */
export function visibleActions(
  context: CommandContext,
  hidden: ReadonlySet<string>,
  catalog = COMMAND_ACTIONS,
): CommandAction[] {
  return allowedActions(context, catalog).filter((action) => action.permanent || !hidden.has(action.id));
}
