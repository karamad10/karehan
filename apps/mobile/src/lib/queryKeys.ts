// React-query key factories. Centralising keys keeps a query and its
// invalidations in lock-step (a mismatch silently breaks cache updates) and
// documents the convention: [domain, ...scope/params].
//
// New hooks should use these. Existing hooks can migrate incrementally — see
// docs/codebase-cleanup.md.
export const qk = {
  seekerProfile: (uid?: string) => ["seeker-profile", uid] as const,
  employerProfile: (uid?: string) => ["employer-profile", uid] as const,
  matchIntent: (audience: string, uid?: string) => ["match-intent", audience, uid] as const,
  matchDigest: (audience: string, uid?: string) => ["match-digest", audience, uid] as const,
};
