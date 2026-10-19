/**
 * Junk-text guard for names that appear publicly (company names, job titles).
 *
 * Production collected companies called "Yes" and "Dddsd" before launch; the
 * review asked that they cannot come back. This catches the obvious cases only:
 * filler words, keyboard mashing and text without a single letter. It is not
 * a moderation system. The database trigger in
 * supabase/migrations/20261019120000_verified_employers.sql mirrors these rules.
 */

/** Words people type to get past a required field. Compared case-insensitively, whole value. */
export const PLACEHOLDER_WORDS = [
  "yes", "no", "ok", "test", "testing", "tester", "demo", "sample", "example",
  "company", "my company", "business", "name", "none", "n/a", "na", "null", "nil",
  "asd", "asdf", "asdasd", "qwe", "qwerty", "abc", "abcd", "xxx", "xyz", "aaa",
  "foo", "bar", "lorem", "lorem ipsum", "nothing", "-", ".",
] as const;

export type PlaceholderIssue = "short" | "no_letters" | "placeholder";

/** Why the text is a placeholder, or null when it reads as real. */
export function placeholderIssue(value: string | null | undefined): PlaceholderIssue | null {
  const text = (value ?? "").trim();
  if (text.length < 2) return "short";
  if (!/\p{L}/u.test(text)) return "no_letters";
  if ((PLACEHOLDER_WORDS as readonly string[]).includes(text.toLowerCase())) return "placeholder";
  // Three of the same letter in a row in a single word ("Dddsd", "aaaa") is
  // mashing; "AAA Corp" is a real name.
  if (!/\s/.test(text) && /(\p{L})\1\1/iu.test(text)) return "placeholder";
  return null;
}
