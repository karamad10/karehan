// Pure rules for ops-alert (when to alert, and what to say), kept apart so
// node --test can import them.
import { FUNCTION_ERRORS } from "./ops-health.ts";

/** Two runs in a row (about 10 minutes), so one blip never wakes anyone. */
export const FAILS_BEFORE_ALERT = 2;
/** ops-alert runs every 10 minutes; three missed runs means it has stopped. */
export const SILENT_AFTER_MINUTES = 35;

export type CheckResult = { name: string; ok: boolean; detail?: string; atOnce?: boolean };
export type OpenCheck = { name: string; fails: number; alerted: boolean; since: string; detail: string };

/**
 * Given the checks that were failing before and this run's results: which are
 * still failing, which have just reached the limit, and which recovered. A
 * problem that is no longer in the results is over, unless it is `unread`.
 */
export function decide(before: OpenCheck[], results: CheckResult[], now: string, unread = (_name: string) => false) {
  const known = new Map(before.map((c) => [c.name, c]));
  const open: OpenCheck[] = [];
  const down: OpenCheck[] = [];
  const up: OpenCheck[] = [];
  for (const r of results) {
    const prev = known.get(r.name);
    if (r.ok) {
      if (prev?.alerted) up.push(prev);
      continue;
    }
    const check: OpenCheck = {
      name: r.name,
      fails: (prev?.fails ?? 0) + 1,
      alerted: prev?.alerted ?? false,
      since: prev?.since ?? now,
      detail: r.detail ?? "",
    };
    open.push(check);
    if (!check.alerted && (r.atOnce || check.fails >= FAILS_BEFORE_ALERT)) down.push(check);
  }
  const seen = new Set(results.map((r) => r.name));
  for (const prev of before) {
    if (seen.has(prev.name)) continue;
    if (unread(prev.name)) open.push(prev);
    else if (prev.alerted) up.push(prev);
  }
  return { open, down, up };
}

/** Before launch the website asks for a password: that prompt means it is up. */
export function pageIsUp(status: number, authenticate: string | null): boolean {
  return status === 200 || (status === 401 && /pre-launch/i.test(authenticate ?? ""));
}

/**
 * An unsigned webhook call must be refused by the function itself, in its own
 * words. Any other refusal (a login check in front of it, a missing secret)
 * would turn away the real events too.
 */
export function webhookIsUp(status: number, body: string): boolean {
  return (status === 400 || status === 401) && body.startsWith("bad signature");
}

export type Message = { title: string; text: string; urgent: boolean };

export function downMessage(down: OpenCheck[]): Message {
  return {
    title: down.length === 1 ? `🔴 TalentSouq: ${down[0].name}` : `🔴 TalentSouq: ${down.length} problems`,
    text: `${down.map((c) => `${c.name}\n${c.detail}`).join("\n\n")}\n\nWhat to do: docs/launch-readiness/RUNBOOK.md in the karehan repo.`,
    urgent: true,
  };
}

export function upMessage(up: OpenCheck[]): Message {
  return {
    title: up.length === 1 ? `✅ Recovered: ${up[0].name}` : `✅ TalentSouq: ${up.length} problems cleared`,
    text: up.map((c) =>
      c.name.startsWith(FUNCTION_ERRORS)
        ? `${c.name}: no new errors in the last 15 minutes (first seen ${c.since}).`
        : `${c.name} is working again (failing since ${c.since}).`
    ).join("\n"),
    urgent: false,
  };
}

/** `silent` is what silentProblem said: without recent runs, "nothing open" means nothing. */
export function dailyMessage(open: OpenCheck[], silent: string | null): Message {
  const lines = [...(silent ? [silent] : []), ...open.map((c) => `${c.name} (since ${c.since})\n${c.detail}`)];
  return {
    title: lines.length ? `TalentSouq daily: ${lines.length} problem(s) still open` : "TalentSouq daily: all green",
    text: lines.length
      ? lines.join("\n\n")
      : "Every production check passed. If this email stops arriving, the checks themselves have stopped.",
    urgent: false,
  };
}

/** Has the 10-minute check gone quiet? Null when it is running. No known run counts as quiet. */
export function silentProblem(lastRun: string | null, now: Date): string | null {
  if (!lastRun) return "The 10-minute check (ops-alert) has no recorded run";
  const minutes = Math.round((now.getTime() - Date.parse(lastRun)) / 60_000);
  return minutes >= SILENT_AFTER_MINUTES ? `The 10-minute check (ops-alert) last ran ${minutes} minutes ago` : null;
}
