import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      keyframes: {
        "table-fetch": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(400%)" },
        },
      },
      animation: {
        "table-fetch": "table-fetch 1.2s ease-in-out infinite",
      },
      colors: {
        ui: {
          bg: "#F7F8FA",
          surface: "#FFFFFF",
          raised: "#F4F6F9",
          border: "#E5E7EB",
          text: "#111827",
          muted: "#6B7280",
          accent: "#3B82F6",
          teal: "#10B981",
        },
        criticality: {
          low: "rgb(var(--criticality-low) / <alpha-value>)",
          medium: "rgb(var(--criticality-medium) / <alpha-value>)",
          high: "rgb(var(--criticality-high) / <alpha-value>)",
          critical: "rgb(var(--criticality-critical) / <alpha-value>)",
        },
        environment: {
          production: "#64748B",
          staging: "#14B8A6",
          development: "#8B5CF6",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
