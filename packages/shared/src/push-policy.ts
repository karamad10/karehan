type Prefs = { push_enabled: boolean; app_status_updates: boolean; new_applicants: boolean } | null | undefined;
export function shouldSendPush(prefs: Prefs, type: "status_update" | "application_received"): boolean {
  const push = prefs?.push_enabled ?? true;
  if (!push) return false;
  if (type === "status_update") return prefs?.app_status_updates ?? true;
  if (type === "application_received") return prefs?.new_applicants ?? true;
  return true;
}
