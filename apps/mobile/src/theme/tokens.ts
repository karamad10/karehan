export const tokens = {
  color: {
    paper: "#F4F6F9",
    surface: "#FFFFFF",
    ink: "#101828",
    muted: "#5D6675",
    line: "#E4E8EE",
    emerald: "#047857",
    emeraldDeep: "#065F46",
    tint: "#E6F4EF",
    indigo: "#1E40AF",
    indigoDeep: "#1E3A8A",
    indigoTint: "#E8EDFB",
    ochre: "#B45309",
    danger: "#DC2626",
    // back-compat aliases (existing Button/Input/Screen/Text read these)
    seeker: "#047857",
    employer: "#1E40AF",
    text: "#101828",
    bg: "#F4F6F9",
    border: "#E4E8EE",
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 8, md: 12, lg: 16, pill: 999 },
  font: {
    sm: 14, md: 16, lg: 22, xl: 30,
    family: { ui: "HankenGrotesk_500Medium", uiBold: "HankenGrotesk_700Bold", display: "HankenGrotesk_700Bold" },
    size: { display: 28, lg: 20, title: 17, body: 15, meta: 13, micro: 12 },
  },
} as const;

export type Tokens = typeof tokens;
