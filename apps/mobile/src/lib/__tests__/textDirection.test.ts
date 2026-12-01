import { plainText, textDirection } from "../textDirection";

describe("textDirection", () => {
  it("reads English as ltr and Arabic as rtl from the first strong letter", () => {
    expect(textDirection("Are you free for a call on Thursday?")).toBe("ltr");
    expect(textDirection("هل أنت متاح يوم الخميس؟")).toBe("rtl");
    expect(textDirection("  123 — Omar")).toBe("ltr");
    expect(textDirection("١٢ — مرحبا Omar")).toBe("rtl");
  });

  it("returns null when there are no letters, so the app language decides", () => {
    expect(textDirection("12:05 · 19/09")).toBeNull();
    expect(textDirection("")).toBeNull();
  });
});

describe("plainText", () => {
  it("joins string and number children and gives up on elements", () => {
    expect(plainText(["Step ", 2])).toBe("Step 2");
    expect(plainText(["a", { type: "b" }])).toBeNull();
  });
});
