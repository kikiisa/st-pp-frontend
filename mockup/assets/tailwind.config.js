tailwind.config = {
  theme: {
    extend: {
      colors: {
        paper: "#f7f5ef",
        canvas: "#e7e4da",
        ink: "#1b1526",
        muted: "#5f5a68",
        line: "#e4e2d9",
        brand: {
          DEFAULT: "#443199",
          50: "#f4f3f9",
          100: "#e5e2f1",
          200: "#c7c1e0",
          300: "#a298cc",
          400: "#7c6fb8",
          600: "#38287d",
          700: "#2e2168",
          800: "#251a53",
          900: "#1b143d",
        },
        accent: {
          DEFAULT: "#df301c",
          soft: "#fbe2df",
          ink: "#7a1c10",
        },
        danger: {
          DEFAULT: "#b3261e",
          soft: "#f7e2dd",
        },
        ok: "#2c7a5e",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ['"Instrument Serif"', "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(27,21,38,.04), 0 12px 32px -12px rgba(27,21,38,.18)",
        lift: "0 2px 4px rgba(27,21,38,.06), 0 24px 48px -20px rgba(27,21,38,.28)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
};
