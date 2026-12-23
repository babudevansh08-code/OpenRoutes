/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        // Atlas Editorial Logistics primary ink & pine scale
        navy: {
          50: '#eef5f4',
          100: '#d7e8e5',
          200: '#a9cec9',
          700: '#164e4f',
          800: '#103b3d',
          900: '#102327',
        },
        pine: {
          950: '#071d1e',
          900: '#0b2a2c',
          800: '#103b3d',
          700: '#164e4f',
          200: '#a9cec9',
          100: '#d7e8e5',
          50: '#eef5f4',
        },
        ink: {
          900: '#102327',
          700: '#2d4448',
          500: '#516669',
          400: '#72878a',
        },
        porcelain: {
          DEFAULT: '#f6f4ef',
          soft: '#f1f5f3',
          warm: '#faf8f4',
        },
        coral: {
          50: '#fff4ed',
          100: '#ffedd5',
          200: '#fdba8c',
          500: '#ff6b4a',
          600: '#ea580c',
          700: '#c2410c',
        },
        jade: {
          50: '#edfaf8',
          100: '#ccfbf1',
          300: '#5eead4',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
        },
        plum: {
          50: '#f4f2ff',
          100: '#ede9fe',
          300: '#c4b5fd',
          600: '#6d28d9',
          700: '#5b21b6',
          800: '#4c1d95',
        },
      },
      boxShadow: {
        soft: '0 2px 16px rgba(11, 42, 44, 0.055), 0 1px 3px rgba(16, 35, 39, 0.04)',
        card: '0 10px 26px rgba(11, 42, 44, 0.085), 0 2px 6px rgba(16, 35, 39, 0.04)',
        cta: '0 6px 18px rgba(15, 118, 110, 0.28)',
      },
    },
  },
  plugins: [],
};
