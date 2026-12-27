/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        np: {
          bg: "#080D18",
          bg2: "#101827",
          card: "#141F30",
          blue: "#3185FF",
          cyan: "#00D9FF",
          green: "#21D68B",
          warn: "#FFB547",
          crit: "#FF4D61",
          text: "#F4F7FC",
          muted: "#8B9BB4",
        },
        navy: {
          950: "#080D18",
          900: "#101827",
          850: "#141F30",
          800: "#1A2940",
          700: "#243754",
        },
      },
      fontFamily: {
        display: ["Space Grotesk", "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
