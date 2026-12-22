// Pure rules for ops-alert (when to alert, and what to say), kept apart so
// node --test can import them.

/** Two runs in a row (about 10 minutes), so one blip never wakes anyone. */
export const FAILS_BEFORE_ALERT = 2;
/** ops-alert runs every 10 minutes; three missed runs means it has stopped. */
export const SILENT_AFTER_MINUTES = 35;

export type CheckResult = { name: string; ok: boolean; detail?: string };
export type OpenCheck = { name: string; fails: number; alerted: boolean; since: string; detail: string };

/**
 * Given the checks that were failing before and this run's results: which are
 * still failing, which have just reached the limit, and which recovered.
 */
export function decide(before: OpenCheck[], results: CheckResult[], now: string) {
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
    if (!check.alerted && check.fails >= FAILS_BEFORE_ALERT) down.push(check);
  }
  return { open, down, up };
}

/** Before launch the website asks for a password: that prompt means it is up. */
export function pageIsUp(status: number, authenticate: string | null): boolean {
  return status === 200 || (status === 401 && /pre-launch/i.test(authenticate ?? ""));
}

/** An unsigned webhook call must be refused. 404 means it is gone, 5xx that it is broken. */
export function webhookIsUp(status: number): boolean {
  return status >= 400 && status < 500 && status !== 404;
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
    text: up.map((c) => `${c.name} is working again (failing since ${c.since}).`).join("\n"),
    urgent: false,
  };
}

export function dailyMessage(open: OpenCheck[]): Message {
  return {
    title: open.length ? `TalentSouq daily: ${open.length} problem(s) still open` : "TalentSouq daily: all green",
    text: open.length
      ? open.map((c) => `${c.name} (since ${c.since})\n${c.detail}`).join("\n\n")
      : "Every production check passed. If this email stops arriving, the checks themselves have stopped.",
    urgent: false,
  };
}

/** For ops-health: has the 10-minute check gone quiet? Null when it is running, or has never run. */
export function silentProblem(lastRun: string | null, now: Date): string | null {
  if (!lastRun) return null;
  const minutes = Math.round((now.getTime() - Date.parse(lastRun)) / 60_000);
  return minutes >= SILENT_AFTER_MINUTES ? `The 10-minute check (ops-alert) last ran ${minutes} minutes ago` : null;
}
