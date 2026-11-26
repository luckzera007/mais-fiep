import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { brand: { DEFAULT: "#1d4ed8", dark: "#0b1f4b", light: "#e8efff" } } } },
  plugins: [],
} satisfies Config;
