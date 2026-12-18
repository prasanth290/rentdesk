import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#EEF2F7",
        surface: "#FFFFFF",
        primary: { DEFAULT: "#1E4882", dark: "#163762", soft: "#E6EDF6" },
        line: "#E3E8EF",
        tablehead: "#F6F8FB",
        amber: "#E2A33D",
        coral: "#D6584A",
        sage: "#4C9A73",
        ink: "#1F2A37",
        muted: "#6B7280",
        status: {
          draft: "#8C8577",
          upcoming: "#2F55D4",
          ongoing: "#E2A33D",
          delivered: "#3D72C4",
          partiallyDelivered: "#2E8B8B",
          postponed: "#8258C9",
          completed: "#4C9A73",
          cancelled: "#516B78",
          pendingCancel: "#C24C86",
          overdue: "#D6584A",
        },
      },
      fontFamily: {
        heading: ["Inter", "sans-serif"],
        body: ["Inter", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
