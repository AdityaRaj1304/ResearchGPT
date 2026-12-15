/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#0E1116",
        surface: "#151921",
        inset: "#1B202A",
        hairline: "#262C38",
        "hairline-strong": "#343C4D",
        ink: {
          primary: "#ECEFF4",
          secondary: "#9AA4B2",
          muted: "#6E7787",
        },
        accent: {
          DEFAULT: "#4B96BD",
          hover: "#5FA9CF",
          soft: "rgba(75, 150, 189, 0.12)",
          border: "rgba(75, 150, 189, 0.32)",
        },
        sage: {
          DEFAULT: "#4CA984",
          soft: "rgba(76, 169, 132, 0.12)",
        },
        ochre: {
          DEFAULT: "#D49B4B",
          soft: "rgba(212, 155, 75, 0.12)",
        },
        crimson: {
          DEFAULT: "#D46A6A",
          soft: "rgba(212, 106, 106, 0.12)",
        },
      },
      fontFamily: {
        serif: ["Source Serif 4", "Georgia", "serif"],
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
