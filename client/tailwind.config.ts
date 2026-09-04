import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#F2F5F3",
        surface: "#FFFFFF",
        primary: "#0F5D52",
        amber: "#E2A33D",
        coral: "#D6584A",
        sage: "#4C9A73",
        ink: "#132420",
        muted: "#5E7B73",
        status: {
          draft: "#8C8577",
          upcoming: "#0F5D52",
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
        heading: ["'Space Grotesk'", "sans-serif"],
        body: ["Inter", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
