import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Manrope", "system-ui", "-apple-system", "sans-serif"],
        display: ["Sora", "Manrope", "system-ui", "sans-serif"],
        mono: ["Space Grotesk", "Manrope", "system-ui", "sans-serif"],
      },
      colors: {
        sky: {
          50: "rgb(var(--rf-50) / <alpha-value>)",
          100: "rgb(var(--rf-100) / <alpha-value>)",
          200: "rgb(var(--rf-200) / <alpha-value>)",
          300: "rgb(var(--rf-300) / <alpha-value>)",
          400: "rgb(var(--rf-400) / <alpha-value>)",
          500: "rgb(var(--rf-500) / <alpha-value>)",
          600: "rgb(var(--rf-600) / <alpha-value>)",
          700: "rgb(var(--rf-700) / <alpha-value>)",
          800: "rgb(var(--rf-800) / <alpha-value>)",
          900: "rgb(var(--rf-900) / <alpha-value>)",
          950: "rgb(var(--rf-950) / <alpha-value>)",
        },
        brand: {
          50: "rgb(var(--rf-50) / <alpha-value>)",
          100: "rgb(var(--rf-100) / <alpha-value>)",
          200: "rgb(var(--rf-200) / <alpha-value>)",
          300: "rgb(var(--rf-300) / <alpha-value>)",
          400: "rgb(var(--rf-400) / <alpha-value>)",
          500: "rgb(var(--rf-500) / <alpha-value>)",
          600: "rgb(var(--rf-600) / <alpha-value>)",
          700: "rgb(var(--rf-700) / <alpha-value>)",
          800: "rgb(var(--rf-800) / <alpha-value>)",
          900: "rgb(var(--rf-900) / <alpha-value>)",
        },
      },
    },
  },
  plugins: [animate],
} satisfies Config;
