import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#FDF9F7',
          100: '#FAF5F2',
          200: '#F3EAE4',
          300: '#E7D8CE',
        },
        blush: {
          50: '#FDF0F3',
          100: '#FADCE3',
          200: '#F3B8C6',
          400: '#E87A90',
          500: '#D9657D',
          600: '#BF4E66',
        },
        champagne: {
          100: '#F4EDE4',
          300: '#DEC9B2',
          500: '#C9A87C',
          700: '#9B7B52',
        },
        espresso: {
          500: '#7B6D68',
          700: '#4A3B35',
          900: '#2E2522',
        },
      },
      fontFamily: {
        serif: ['var(--font-playfair)', 'Georgia', 'serif'],
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        boutique: '0 8px 30px rgba(46, 37, 34, 0.05)',
        'boutique-hover': '0 14px 36px rgba(46, 37, 34, 0.09)',
      },
    },
  },
  plugins: [],
};

export default config;
