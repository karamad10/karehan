import { isThreadUnread } from "../useMessages";

// The rule under test is pure; the module it lives in reaches Supabase (and
// through it AsyncStorage) at import time, which does not exist under jest.
jest.mock("../../lib/supabase", () => ({ supabase: {} }));

const ME = "me";
const thread = (over: Partial<{ id: string; lastAt: string; lastSenderId: string | null }> = {}) => ({
  id: "t1",
  lastAt: "2026-09-21T18:15:04.12+00:00",
  lastSenderId: "them",
  ...over,
});

describe("isThreadUnread", () => {
  it("counts a message from someone else that has never been opened", () => {
    expect(isThreadUnread(thread(), ME, {})).toBe(true);
  });

  it("never counts your own message", () => {
    expect(isThreadUnread(thread({ lastSenderId: ME }), ME, {})).toBe(false);
  });

  it("does not count a thread read after its newest message", () => {
    expect(isThreadUnread(thread(), ME, { t1: "2026-09-21T18:20:00.000Z" })).toBe(false);
  });

  it("counts a message that arrived after the thread was read", () => {
    expect(isThreadUnread(thread(), ME, { t1: "2026-09-21T18:10:00.000Z" })).toBe(true);
  });

  /**
   * The bug behind the badge that would not clear: Postgres renders the message
   * timestamp with a `+00:00` offset and a variable number of fractional
   * digits, while the read marker is a JS `toISOString()` ending in `Z`. The
   * same instant compares as *greater* lexicographically, so the thread stayed
   * unread forever no matter how often it was opened.
   */
  it("treats the same instant in two ISO spellings as read", () => {
    expect(isThreadUnread(thread(), ME, { t1: "2026-09-21T18:15:04.120Z" })).toBe(false);
  });

  it("falls back to unread when a timestamp cannot be parsed", () => {
    expect(isThreadUnread(thread(), ME, { t1: "not a date" })).toBe(true);
  });
});
