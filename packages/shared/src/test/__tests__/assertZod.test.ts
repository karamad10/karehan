import { z } from "zod";
import { expectParseFailure, expectParseSuccess } from "../assertZod";

describe("Zod test assertions", () => {
  const schema = z.object({ email: z.string().email() });

  it("returns parsed data for successful parses", () => {
    expect(expectParseSuccess(schema, { email: "person@example.com" })).toEqual({
      email: "person@example.com",
    });
  });

  it("asserts parse failures and optional messages", () => {
    expectParseFailure(schema, { email: "nope" }, /invalid email/i);
  });
});
