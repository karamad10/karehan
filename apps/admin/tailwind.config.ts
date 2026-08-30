import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F3EDE3", surface: "#FFFFFF", ink: "#241F18", muted: "#94897A",
        line: "#EBE4D7", emerald: "#1F6F5C", indigo: "#2B3A67", indigoDeep: "#1C2747",
        indigoTint: "#E7EAF2", ochre: "#BC8118", danger: "#B23B3B",
        emeraldTint: "#E3EDE6", ochreTint: "#FBEEE0", dangerTint: "#F6E3E3",
        violet: "#6D5BD0", teal: "#2A9D8F", sky: "#3B82C4", rose: "#C2557A",
        violetTint: "#ECE9FA", tealTint: "#E0F0EE", skyTint: "#E3EEF7", roseTint: "#F7E6EE",
      },
    },
  },
  plugins: [],
};
export default config;
