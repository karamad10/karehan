// Auto-insert dashes while typing: "20260615" → "2026-06-15".
export const formatDateInput = (x: string): string => {
  const d = x.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
};
