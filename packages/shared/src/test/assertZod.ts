import type { z } from "zod";

export function expectParseSuccess<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  value: unknown
): z.infer<TSchema> {
  const result = schema.safeParse(value);
  expect(result.success).toBe(true);
  if (!result.success) throw new Error("Expected schema parse to succeed");
  return result.data;
}

export function expectParseFailure(schema: z.ZodTypeAny, value: unknown, message?: string | RegExp) {
  const result = schema.safeParse(value);
  expect(result.success).toBe(false);
  if (result.success) throw new Error("Expected schema parse to fail");

  if (message) {
    const messages = result.error.issues.map((issue) => issue.message).join("\n");
    expect(messages).toEqual(expect.stringMatching(message));
  }
}
