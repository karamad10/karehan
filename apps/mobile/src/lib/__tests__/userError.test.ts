import { UserError, errorText } from "../userError";
import { translate } from "../../i18n/translate";

const ar = (k: string, v?: Record<string, string | number>) => translate("ar", k, v);
const en = (k: string, v?: Record<string, string | number>) => translate("en", k, v);

it("keeps an English message for logs and translates on display", () => {
  const e = new UserError("Upload failed ({status})", { status: 413 });
  expect(e.message).toBe("Upload failed (413)");
  expect(errorText(e, en)).toBe("Upload failed (413)");
  expect(errorText(e, ar)).toContain("413");
  expect(errorText(e, ar)).not.toContain("Upload failed");
});

it("translates label variables, and only those", () => {
  const e = new UserError("You don't have enough {credit} left.", { credit: "AI Credits" }, ["credit"]);
  expect(errorText(e, ar)).not.toMatch(/AI Credits|enough/);
});

it("translates a plain Error whose message is a key, and passes a server sentence through", () => {
  expect(errorText(new Error("Please try again."), ar)).toBe(translate("ar", "Please try again."));
  expect(errorText(new Error("duplicate key value violates unique constraint"), ar)).toBe(
    "duplicate key value violates unique constraint",
  );
});

it("falls back when there is nothing to show", () => {
  expect(errorText(null, ar)).toBe(translate("ar", "Please try again."));
  expect(errorText({ message: "  " }, en)).toBe("Please try again.");
  expect(errorText("Network error. Check your connection and try again.", en)).toBe(
    "Network error. Check your connection and try again.",
  );
});
