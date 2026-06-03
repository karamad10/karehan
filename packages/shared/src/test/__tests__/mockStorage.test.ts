import { createMockStorage } from "../mockStorage";

describe("createMockStorage", () => {
  it("reads existing values", async () => {
    const storage = createMockStorage({ session: "stored" });

    await expect(storage.getItem("session")).resolves.toBe("stored");
    await expect(storage.getItem("missing")).resolves.toBeNull();
  });

  it("sets and removes values", async () => {
    const storage = createMockStorage();

    await storage.setItem("session", "next");
    expect(storage.values.session).toBe("next");

    await storage.removeItem("session");
    expect(storage.values.session).toBeUndefined();
  });
});
