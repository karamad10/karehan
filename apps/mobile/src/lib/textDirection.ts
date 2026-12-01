/**
 * The direction a piece of user-written text reads in, from its first strong
 * letter — the rule browsers use for `dir="auto"`. Returns null when the text
 * has no letters at all (numbers, dates, punctuation), so the caller can fall
 * back to the app's language.
 *
 * Why it matters: an English message shown in the Arabic app was laid out as
 * an RTL paragraph, which moves its trailing punctuation to the wrong end
 * ("?on Thursday").
 */
export function textDirection(text: string): "rtl" | "ltr" | null {
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (
      (c >= 0x0590 && c <= 0x08ff) || // Hebrew, Arabic, Syriac, Thaana, Arabic ext.
      (c >= 0xfb1d && c <= 0xfdff) || // Hebrew + Arabic presentation forms A
      (c >= 0xfe70 && c <= 0xfeff) // Arabic presentation forms B
    ) {
      return "rtl";
    }
    if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || (c >= 0xc0 && c <= 0x24f)) {
      return "ltr";
    }
  }
  return null;
}

/** The plain text of a Text's children, when they are only strings and numbers. */
export function plainText(children: unknown): string | null {
  if (typeof children === "string") return children;
  if (typeof children === "number") return String(children);
  if (Array.isArray(children) && children.every((c) => typeof c === "string" || typeof c === "number")) {
    return children.join("");
  }
  return null;
}
