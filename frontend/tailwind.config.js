/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          900: '#0D0F12',
          800: '#121417',
          700: '#181A1E',
          600: '#23262D',
          border: 'rgba(212, 175, 55, 0.35)',
        },
        gold: {
          light: '#F3E5AB',
          DEFAULT: '#D4AF37',
          dark: '#AA7C11',
        },
        emerald: {
          DEFAULT: '#2ECC71',
          dark: '#1E8449',
        }
      },
      backgroundImage: {
        'gold-gradient': 'linear-gradient(135deg, #D4AF37 0%, #AA7C11 50%, #F3E5AB 100%)',
        'card-gradient': 'linear-gradient(180deg, rgba(28, 32, 38, 0.9) 0%, rgba(18, 20, 23, 0.95) 100%)',
      }
    },
  },
  plugins: [],
}
