import type { Config } from "tailwindcss";

/**
 * The website's "Refresh" design (TalentSouq-ui apps/web/src/app/globals.css, --ts-* tokens):
 * forest ink and actions, warm paper, flat white cards, a pale-orange soft accent, near-square corners,
 * and a light hand on type (nothing heavier than medium). Use these semantic names only.
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F3F3F1",
        surface: "#FFFFFF",
        surface2: "#EFF3F6",
        ink: "#0F3D35",
        muted: "#46605A",
        subtle: "#566C67",
        line: "#D5DCD9",
        lineSoft: "#E2E6E4",
        field: "#C5CFCB",
        primary: "#0F3D35",
        primaryDeep: "#0A2C26",
        primaryTint: "#FCE8D6",
        onPrimaryTint: "#8A4508",
        accent: "#EA7C20",
        accentDeep: "#8A4B0A",
        accentTint: "#FBE1CB",
        success: "#177344",
        successTint: "#DCEDE3",
        danger: "#B42318",
        dangerTint: "#F8DED9",
        slateTint: "#E7ECEA",
        focus: "#1D7F69",
        focusRing: "#CDE7DF",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Arial", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "Arial", "sans-serif"],
      },
      // As on the website: semibold and bold resolve to medium.
      fontWeight: { semibold: "500", bold: "500", extrabold: "500" },
      borderRadius: { xs: "2px", sm: "4px", DEFAULT: "6px", md: "6px", lg: "6px", xl: "6px", "2xl": "12px" },
      boxShadow: {
        card: "0 2px 10px rgba(15, 61, 53, .06)",
        lift: "0 8px 24px rgba(15, 61, 53, .09)",
      },
      keyframes: {
        "route-progress": { "0%": { transform: "scaleX(0)" }, "60%": { transform: "scaleX(.7)" }, "100%": { transform: "scaleX(.92)" } },
        "fade-in": { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        "route-progress": "route-progress 8s cubic-bezier(.1,.6,.2,1) forwards",
        "fade-in": "fade-in .2s ease-out both",
      },
    },
  },
  plugins: [],
};
export default config;
