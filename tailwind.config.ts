import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#0A1628",
          2: "#12223D",
          3: "#18304F",
        },
        emerald: {
          DEFAULT: "#1E8F6A",
          light: "#2BB889",
          dark: "#166B50",
          pale: "#E8F6F1",
        },
        gold: {
          DEFAULT: "#D4A853",
          light: "#F0D48A",
          pale: "#FBF5E6",
        },
        cream: "#F7F6F3",
        mist: "#EEF2F6",
        slate: {
          text: "#5C6F85",
        },
        danger: "#DC4A4A",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        serif: ["var(--font-instrument)", "Georgia", "serif"],
      },
      boxShadow: {
        glass: "0 8px 32px rgba(10, 22, 40, 0.08), inset 0 1px 0 rgba(255,255,255,0.6)",
        soft: "0 10px 40px rgba(10, 22, 40, 0.08)",
        glow: "0 0 0 1px rgba(212,168,83,0.2), 0 12px 40px rgba(212,168,83,0.15)",
        emerald: "0 10px 30px rgba(30, 143, 106, 0.25)",
      },
      backgroundImage: {
        'hero-radial': 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(46, 184, 137, 0.25), transparent 60%)',
        'gold-radial': 'radial-gradient(ellipse 50% 40% at 80% 20%, rgba(212, 168, 83, 0.18), transparent 60%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '1' },
        },
        'slide-in-right': {
          '0%': { opacity: '0', transform: 'translateX(20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-in': 'fade-in 0.6s ease both',
        'float': 'float 8s ease-in-out infinite',
        'pulse-soft': 'pulse-soft 4s ease-in-out infinite',
        'slide-in-right': 'slide-in-right 0.5s ease both',
        'shimmer': 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [],
};
export default config;
