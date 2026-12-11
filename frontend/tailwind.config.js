/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta SABI
        navy:    { DEFAULT: '#0d1b2a', 800: '#0d1b2a', 700: '#112236', 600: '#152a42' },
        teal:    { DEFAULT: '#1db88a', 400: '#2de8a0', 300: '#5ef0ba', 600: '#14916c' },
        gold:    { DEFAULT: '#f0c040', 400: '#f5d060' },
        surface: '#1a2a3a',
        card:    '#1f3045',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
