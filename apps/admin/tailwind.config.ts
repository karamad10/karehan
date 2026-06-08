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
      },
    },
  },
  plugins: [],
};
export default config;
