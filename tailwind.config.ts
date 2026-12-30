import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#14211d",
        muted: "#55655f",
        line: "#d5dedb",
        mist: "#f1f5f4",
        pine: { DEFAULT: "#0f4c3a", dark: "#0a3629", soft: "#dfece7" },
        brick: { DEFAULT: "#b8432a", dark: "#97341f" },
        sky: "#d9e9f0",
      },
      fontFamily: {
        sans: ['"Figtree Variable"', "system-ui", "sans-serif"],
        display: ['"Bricolage Grotesque Variable"', '"Figtree Variable"', "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
