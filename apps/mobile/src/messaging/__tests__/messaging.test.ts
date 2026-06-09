import { unreadCount, groupByDay, type MessageRow } from "../messaging";

const msg = (over: Partial<MessageRow>): MessageRow => ({
  id: Math.random().toString(36).slice(2),
  application_id: "app-1",
  sender_id: "other",
  body: "hi",
  read_at: null,
  created_at: "2026-06-09T10:00:00.000Z",
  ...over,
});

it("counts only incoming, unread messages", () => {
  const rows = [
    msg({ sender_id: "other", read_at: null }),
    msg({ sender_id: "other", read_at: "2026-06-09T11:00:00Z" }),
    msg({ sender_id: "me", read_at: null }),
  ];
  expect(unreadCount(rows, "me")).toBe(1);
});

it("groups messages by calendar day in order", () => {
  const rows = [
    msg({ created_at: "2026-06-08T22:00:00.000Z" }),
    msg({ created_at: "2026-06-09T08:00:00.000Z" }),
    msg({ created_at: "2026-06-09T09:00:00.000Z" }),
  ];
  const groups = groupByDay(rows);
  expect(groups.map((g) => g.day)).toEqual(["2026-06-08", "2026-06-09"]);
  expect(groups[1].messages).toHaveLength(2);
});

it("starts a new group when a same-day message is not consecutive", () => {
  const rows = [
    msg({ created_at: "2026-06-09T08:00:00.000Z" }),
    msg({ created_at: "2026-06-10T08:00:00.000Z" }),
    msg({ created_at: "2026-06-09T09:00:00.000Z" }),
  ];
  const groups = groupByDay(rows);
  expect(groups.map((g) => g.day)).toEqual(["2026-06-09", "2026-06-10", "2026-06-09"]);
});
