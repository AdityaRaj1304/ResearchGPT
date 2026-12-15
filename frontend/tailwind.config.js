/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--bg-canvas) / <alpha-value>)",
        surface: "rgb(var(--bg-surface) / <alpha-value>)",
        inset: "rgb(var(--bg-inset) / <alpha-value>)",
        hairline: "rgb(var(--border-hairline) / <alpha-value>)",
        "hairline-strong": "rgb(var(--border-strong) / <alpha-value>)",
        ink: {
          primary: "rgb(var(--text-primary) / <alpha-value>)",
          secondary: "rgb(var(--text-secondary) / <alpha-value>)",
          muted: "rgb(var(--text-muted) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--accent) / <alpha-value>)",
          hover: "rgb(var(--accent-hover) / <alpha-value>)",
          fg: "rgb(var(--accent-fg) / <alpha-value>)",
          soft: "var(--accent-soft)",
          border: "var(--accent-border)",
        },
        sage: {
          DEFAULT: "rgb(var(--sage) / <alpha-value>)",
          soft: "var(--sage-soft)",
        },
        ochre: {
          DEFAULT: "rgb(var(--ochre) / <alpha-value>)",
          soft: "var(--ochre-soft)",
        },
        crimson: {
          DEFAULT: "rgb(var(--crimson) / <alpha-value>)",
          soft: "var(--crimson-soft)",
        },
      },
      fontFamily: {
        serif: ['"Newsreader"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
