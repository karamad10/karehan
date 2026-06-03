export const tokens = {
  color: {
    paper: "#F2ECE1",
    surface: "#FFFDF8",
    ink: "#231F18",
    muted: "#8C8273",
    line: "#EAE2D4",
    emerald: "#1F6F5C",
    emeraldDeep: "#164C3F",
    tint: "#E3EDE6",
    indigo: "#2B3A67",
    indigoDeep: "#1E2A4D",
    indigoTint: "#E5E8F0",
    ochre: "#C2871C",
    danger: "#B4453A",
    // back-compat aliases (existing Button/Input/Screen/Text read these)
    seeker: "#1F6F5C",
    employer: "#2B3A67",
    text: "#231F18",
    bg: "#F2ECE1",
    border: "#EAE2D4",
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { sm: 8, md: 12, lg: 20, pill: 999 },
  font: {
    sm: 13, md: 15, lg: 20, xl: 28,
    family: { ui: "HankenGrotesk_500Medium", uiBold: "HankenGrotesk_700Bold", display: "Fraunces_600SemiBold" },
    size: { display: 24, lg: 18, title: 16, body: 14, meta: 12, micro: 11 },
  },
} as const;

export type Tokens = typeof tokens;
