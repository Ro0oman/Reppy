/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          500: 'hsl(var(--primary))',
          600: 'hsl(var(--primary) / 0.9)',
          DEFAULT: 'hsl(var(--primary))',
        },
        'bolt-orange': 'hsl(var(--primary))',
        'deep-abyss': 'hsl(var(--background))',
        'steel-grey': 'hsl(var(--surface))',
        surface: 'hsl(var(--surface))',
        'neon-lime': 'hsl(var(--accent))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        muted: 'hsl(var(--muted))',
        card: 'hsla(var(--card))',
        border: 'hsla(var(--border))',
      },
      fontFamily: {
        // La familia la decide el estilo activo (tokens.css / grafito.css).
        sans: ['var(--os-font-body)'],
        mono: ['var(--os-font-mono)'],
        display: ['var(--os-font-display)'],
      },
      // Tres radios y ya: controles, tarjetas y hojas (tokens.css / grafito.css).
      borderRadius: {
        lg: 'var(--os-radius)',
        xl: 'var(--os-radius-card)',
        '2xl': 'var(--os-radius-card)',
        '3xl': 'var(--os-radius-sheet)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      }
    },
  },
  plugins: [],
}
