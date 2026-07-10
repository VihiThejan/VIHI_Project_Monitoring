import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dae6ff',
          500: '#3b6ef5',
          600: '#2d55d8',
          700: '#2543ae',
          900: '#1a2a5e',
        },
      },
    },
  },
  plugins: [],
};

export default config;
