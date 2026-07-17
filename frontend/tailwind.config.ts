import type { Config } from "tailwindcss";

/**
 * Design tokens from the AgroShield premium handoff.
 * Colors are OKLCH with an <alpha-value> slot so Tailwind opacity
 * modifiers (e.g. `bg-accent/15`) work as expected.
 */
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Surfaces
        base: "oklch(0.16 0.018 280 / <alpha-value>)",
        surface: "oklch(0.20 0.02 280 / <alpha-value>)",

        // Text hierarchy
        ink: {
          DEFAULT: "oklch(0.95 0.008 280 / <alpha-value>)",
          soft: "oklch(0.75 0.02 280 / <alpha-value>)",
          muted: "oklch(0.62 0.02 280 / <alpha-value>)",
          dim: "oklch(0.58 0.02 280 / <alpha-value>)",
          faint: "oklch(0.55 0.02 280 / <alpha-value>)",
          ghost: "oklch(0.50 0.02 280 / <alpha-value>)",
        },

        // Accents
        accent: "oklch(0.68 0.17 275 / <alpha-value>)", // indigo — primary / farmer
        violet: "oklch(0.63 0.17 300 / <alpha-value>)", // purple — underwriter
        info: "oklch(0.68 0.14 238 / <alpha-value>)", // blue — info / oracle
        ok: "oklch(0.72 0.17 145 / <alpha-value>)", // green — success
        warn: "oklch(0.78 0.15 70 / <alpha-value>)", // amber — pending

        // Severity gradient (high risk → safe)
        band: {
          catastrophic: "oklch(0.60 0.20 322 / <alpha-value>)",
          severe: "oklch(0.62 0.19 298 / <alpha-value>)",
          moderate: "oklch(0.63 0.18 272 / <alpha-value>)",
          mild: "oklch(0.68 0.14 238 / <alpha-value>)",
          none: "oklch(0.72 0.17 145 / <alpha-value>)",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-space-grotesk)", "Space Grotesk", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
        hero: "24px",
      },
      fontSize: {
        hero: ["44px", { lineHeight: "1.12", letterSpacing: "-0.01em" }],
      },
    },
  },
  plugins: [],
} satisfies Config;
