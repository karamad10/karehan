import type { CreateClientOptions } from "../supabase";

export function createMockStorage(initialValues: Record<string, string> = {}): NonNullable<CreateClientOptions["storage"]> & {
  values: Record<string, string>;
} {
  const values = { ...initialValues };

  return {
    values,
    getItem: jest.fn(async (key: string) => values[key] ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      values[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete values[key];
    }),
  };
}
