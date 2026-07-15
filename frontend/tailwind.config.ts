import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        soil: {
          50: "#f6f5f0",
          100: "#e9e6d9",
          800: "#3f3a2e",
          900: "#2a2620",
        },
        leaf: {
          400: "#4caf7a",
          500: "#2e9e5b",
          600: "#1f7d45",
          700: "#175f34",
        },
        rain: {
          400: "#4aa3e0",
          500: "#2b7fc4",
          600: "#1f629b",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
