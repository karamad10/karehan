export const tokens = {
  color: {
    seeker: "#34c759",     // placeholder — replace with brand
    employer: "#4f8cff",   // placeholder — replace with brand
    text: "#1a1a2e",
    muted: "#6b7280",
    bg: "#f4f5f8",
    surface: "#ffffff",
    danger: "#ff3b30",
    border: "#e5e7eb",
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 6, md: 10, lg: 16 },
  font: { sm: 13, md: 15, lg: 20, xl: 28 },
} as const;

export type Tokens = typeof tokens;
