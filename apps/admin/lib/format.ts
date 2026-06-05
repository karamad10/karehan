export const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString() : "—");
export const fmtMoney = (n: number) => `SAR ${n.toLocaleString()}`;
