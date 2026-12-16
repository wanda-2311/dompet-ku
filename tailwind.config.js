/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif']
      },
      colors: {
        obsidian: {
          950: '#0B0A12',
          900: '#12101C',
          850: '#171525',
          800: '#1E1B2E',
          700: '#2A2640'
        },
        violetglow: {
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9'
        }
      },
      boxShadow: {
        glow: '0 10px 30px -10px rgba(139, 92, 246, 0.45)',
        card: '0 8px 24px -8px rgba(0, 0, 0, 0.45)'
      }
    }
  },
  plugins: []
};
