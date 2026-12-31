import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#0E1013', 900: '#15181D', 800: '#1C2027', 700: '#272C35', 600: '#3A404B', 500: '#5B6270' },
        mist: '#A3AAB8',
        accent: { DEFAULT: '#3D6DFF', hover: '#5C85FF', deep: '#2447C9' },
      },
      fontFamily: {
        sans: ['var(--font-latin)', 'var(--font-arabic)', 'system-ui', 'sans-serif'],
      },
      borderRadius: { DEFAULT: '6px', md: '8px', lg: '10px' },
    },
  },
  plugins: [],
};
export default config;
