export type MessageRow = {
  id: string;
  application_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export function unreadCount(messages: MessageRow[], myId: string): number {
  return messages.filter((m) => m.sender_id !== myId && !m.read_at).length;
}

export type DayGroup = { day: string; messages: MessageRow[] };

export function groupByDay(messages: MessageRow[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const m of messages) {
    const day = m.created_at.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.messages.push(m);
    else groups.push({ day, messages: [m] });
  }
  return groups;
}
