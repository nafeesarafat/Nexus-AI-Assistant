/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#050914",
        sidebar: "#080F1D",
        panel: "#0B1424",
        panel2: "#101D30",
        cyan: "#00D9FF",
        blue: "#176BFF",
        purple: "#9B6BFF",
        text: "#F4F8FF",
        muted: "#8998AE",
        border: "rgba(120,160,210,0.13)",
      },
      fontFamily: {
        sans: ["Inter", "Geist", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 24px rgba(0,217,255,0.12)",
        panel: "0 8px 32px rgba(0,0,0,0.45)",
      },
    },
  },
  plugins: [],
};
