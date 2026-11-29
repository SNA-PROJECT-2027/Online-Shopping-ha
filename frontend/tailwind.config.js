/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"],
  theme: {
    extend: {
      colors: {
        canvas: "#f4f4f2",
        surface: "#f8f8f6",
        ink: "#111111",
        muted: "#6b6b68",
        hairline: "#dcdcd7",
      },
      fontFamily: {
        display: ['"Archivo"', '"Plus Jakarta Sans"', "sans-serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
    },
  },
  plugins: [],
};
