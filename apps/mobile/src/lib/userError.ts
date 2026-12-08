import { interpolate } from "../i18n/translate";

type Vars = Record<string, string | number>;
type Translate = (key: string, vars?: Vars) => string;

/**
 * An error meant for the user, thrown from code that has no React context.
 *
 * Hooks throw, screens show — but a hook cannot call `t()`, and a sentence with
 * a value in it ("Upload failed (413)") has no table entry once it is glued
 * together. So the error carries its key and its values, and `errorText` does
 * the translation where the message is displayed. `message` stays the English
 * sentence, for logs and Sentry.
 */
export class UserError extends Error {
  readonly key: string;
  readonly vars?: Vars;
  /** Names of `vars` whose values are themselves translation keys (a credit or plan label). */
  readonly labelVars: readonly string[];

  constructor(key: string, vars?: Vars, labelVars: readonly string[] = []) {
    super(interpolate(key, vars));
    this.name = "UserError";
    this.key = key;
    this.vars = vars;
    this.labelVars = labelVars;
  }
}

/**
 * The text to show for any caught error, in the app's language.
 *
 * Client errors and the shared auth/validation messages are English keys with
 * Arabic entries; a server's own sentence has no entry and is shown as sent.
 */
export function errorText(error: unknown, t: Translate, fallback = "Please try again."): string {
  if (error instanceof UserError) {
    const vars = error.vars
      ? Object.fromEntries(
          Object.entries(error.vars).map(([k, v]) => [k, error.labelVars.includes(k) ? t(String(v)) : v]),
        )
      : undefined;
    return t(error.key, vars);
  }
  if (typeof error === "string" && error.trim()) return t(error);
  const own = (error as { message?: unknown } | null)?.message;
  // Codes raised by the database's safety rules (migration 20261209090000).
  if (typeof own === "string" && own.includes("objectionable_content")) {
    return t("This breaks our community rules. Please edit it and try again.");
  }
  if (typeof own === "string" && own.includes("blocked_user")) {
    return t("You can't message this person.");
  }
  return typeof own === "string" && own.trim() ? t(own) : t(fallback);
}
