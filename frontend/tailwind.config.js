/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: ['class'],
  theme: {
    container: { center: true, padding: '2rem', screens: { '2xl': '1400px' } },
    extend: {
      colors: {
        // ── "Indigo & Slate" palette ──────────────────────────────
        // clinic = indigo primary (kept the name so existing classes re-theme)
        clinic: {
          DEFAULT: '#4F46E5',
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
        },
        // azure = secondary blue
        azure: { DEFAULT: '#3B82F6', light: '#60A5FA', dark: '#2563EB' },
        // coral = rose error accent
        coral: { DEFAULT: '#FB7185', light: '#FDA4AF', dark: '#E11D48' },
        // gold = muted heritage gold micro-accent
        gold: { DEFAULT: '#C8A24A', light: '#E3C77A', dark: '#9A7B2E' },
        // iris = violet accent within the indigo family
        iris: { DEFAULT: '#7C6FF0', light: '#A99BF7', dark: '#5B4ED6', deep: '#3A2F9E' },
        // plum = magenta accent for richer mesh backgrounds
        plum: { DEFAULT: '#C86FD6', light: '#E0A9E8' },
        // navy = deep indigo depth (headings, dark surfaces)
        navy: { DEFAULT: '#1E1B4B', light: '#312E81', dark: '#14123A' },
        mint: { DEFAULT: '#EEF2FF' },
        enamel: { DEFAULT: '#F7F8FC' },
        // grade colours
        'grade-a': '#10B981',
        'grade-b': '#F59E0B',
        'grade-c': '#F97316',
        'grade-d': '#64748B',
        // semantic
        background: '#FFFFFF',
        foreground: '#1E1B4B',
        border: '#E2E8F0',
        primary: { DEFAULT: '#4F46E5', foreground: '#FFFFFF' },
        accent: { DEFAULT: '#C8A24A', foreground: '#1E1B4B' },
        destructive: { DEFAULT: '#EF4444', foreground: '#FFFFFF' },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        serif: ['"Instrument Serif"', '"Fraunces"', 'serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        devanagari: ['"Tiro Devanagari Hindi"', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        sm: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      boxShadow: {
        // ── soft, layered "naifs" elevations ──
        glass: '0 18px 42px rgba(11, 34, 51, 0.08)',
        'glass-lg': '0 28px 70px rgba(11, 34, 51, 0.12)',
        'glass-xl': '0 34px 90px rgba(11, 34, 51, 0.16)',
        'glass-2xl': '0 42px 110px rgba(11, 34, 51, 0.22)',
        lift: '0 12px 28px rgba(11, 34, 51, 0.06)',
        'inset-hair': 'inset 0 0 0 1px rgba(255, 255, 255, 0.6)',
        'neon-teal': '0 0 20px rgba(20,184,166,0.5), 0 0 40px rgba(20,184,166,0.25)',
        'neon-gold': '0 0 20px rgba(252,211,77,0.5), 0 0 40px rgba(252,211,77,0.25)',
        'neon-coral': '0 0 20px rgba(251,113,133,0.5), 0 0 40px rgba(251,113,133,0.25)',
      },
      keyframes: {
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'slide-up': { from: { transform: 'translateY(10px)', opacity: 0 }, to: { transform: 'translateY(0)', opacity: 1 } },
        'pulse-ring': { '0%': { transform: 'scale(0.9)', opacity: 0.7 }, '100%': { transform: 'scale(1.6)', opacity: 0 } },
        'soft-float': { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        sheen: { '0%': { transform: 'translateX(-120%)' }, '100%': { transform: 'translateX(120%)' } },
      },
      animation: {
        shimmer: 'shimmer 2s linear infinite',
        'fade-in': 'fade-in 200ms ease-out',
        'slide-up': 'slide-up 300ms ease-out',
        'pulse-ring': 'pulse-ring 1.6s ease-out infinite',
        'soft-float': 'soft-float 7s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
