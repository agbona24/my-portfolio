import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        ink: { 950: "#04050c", 900: "#070a17", 850: "#0a0e20", 800: "#0e1329", 700: "#161c3a", 600: "#232b52" },
        volt: { DEFAULT: "#3b82f6", soft: "#60a5fa", cyan: "#38bdf8" },
        iris: { DEFAULT: "#7c3aed", soft: "#a78bfa" },
      },
      fontFamily: {
        display: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
