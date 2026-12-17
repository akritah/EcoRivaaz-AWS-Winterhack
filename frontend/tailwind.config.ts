import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { vermillion: "#C83E36", sindoor: "#A92D32", marigold: "#EF8D32", turmeric: "#F5C44E", ivory: "#FFF7E8", peach: "#F5D6C2", gold: "#C49A45", wine: "#642E35" },
    fontFamily: { display: ["var(--font-rozha)", "serif"], body: ["var(--font-mukta)", "system-ui", "sans-serif"] },
    boxShadow: { invite: "0 6px 24px -8px rgba(100,46,53,.25)" },
  } },
  plugins: [],
} satisfies Config;
