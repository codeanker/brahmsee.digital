const colors = require('tailwindcss/colors')
const { spacing } = require('tailwindcss/defaultTheme')

// Die Grundschrift ist 14px groß. Abstände zählen trotzdem in Schritten von 4px, wie im Entwurf.
const spacingInPx = Object.fromEntries(
  Object.entries(spacing).map(([name, value]) => [name, value.endsWith('rem') ? `${parseFloat(value) * 16}px` : value])
)

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  important: true,
  content: [
    './index.html',
    './public/**/*.html',
    './src/**/*.{js,jsx,ts,tsx,vue}',
    '../packages/**/*.{js,jsx,ts,tsx,vue}',
  ],
  theme: {
    spacing: spacingInPx,
    container: {
      center: true,
      padding: '1rem',
      screens: {
        sm: '540px',
        md: '720px',
        lg: '960px',
        xl: '1140px',
      },
    },
    fontFamily: {
      sans: [
        '"Inter var", sans-serif',
        {
          fontFeatureSettings: '"calt", "ss01", "ss02", "dlig"',
        },
      ],
      mono: ['"Inconsolate", monospace'],
    },
    extend: {
      // 2xl beginnt bei 1536px
      screens: {
        '3xl': '1920px',
      },
      // Menü und Blende setzen die Variablen auf großen Bildschirmen höher, siehe assets/breiten.scss
      fontSize: {
        xs: ['var(--schrift-xs, 12px)', 'var(--zeile-xs, 16px)'],
        sm: ['var(--schrift-sm, 13px)', 'var(--zeile-sm, 18px)'],
        base: ['var(--schrift-base, 14px)', 'var(--zeile-base, 20px)'],
        lg: ['var(--schrift-lg, 16px)', 'var(--zeile-lg, 24px)'],
        xl: ['var(--schrift-xl, 18px)', 'var(--zeile-xl, 26px)'],
        '2xl': ['24px', '31px'],
      },
      borderRadius: {
        md: '6px',
        lg: '8px',
        xl: '12px',
        '2xl': '16px',
        '3xl': '24px',
      },
      colors: {
        success: colors.lime,
        warning: colors.yellow,
        danger: colors.red,
        primary: colors.green,
        secondary: colors.green,
        muted: colors.gray,
        gray: colors.slate,
        white: colors.white,
        black: colors.black,
        dark: {
          primary: colors.gray[950],
          secondary: colors.gray[900],
        },
      },
      zIndex: {
        '-1': '-1',
        dropdown: '1000',
        sticky: '1020',
        fixed: '1030',
        'modal-backdrop': '1040',
        modal: '1050',
        popover: '1060',
        tooltip: '1070',
      },
      borderColor: {
        transparent: 'transparent',
      },
      backgroundImage: {
        public: "url('/src/assets/images/publicBg.webp')",
      },
      gridTemplateColumns: {
        switch: 'min-content minmax(0, 1fr)',
        // Inhalt mit rechter Spalte
        detail: 'minmax(0, 1fr) var(--rechte-spalte, 300px)',
        'detail-breit': 'minmax(0, 1fr) var(--rechte-spalte, 320px)',
      },
      boxShadow: {
        hover: '0px 0px 12px 0px rgba(0,0,0,0.06);',
      },
      keyframes: {
        progress: {
          '0%': { transform: ' translateX(0) scaleX(0)' },
          '40%': { transform: 'translateX(0) scaleX(0.4)' },
          '100%': { transform: 'translateX(100%) scaleX(0.5)' },
        },
      },
      animation: {
        progress: 'progress 1s infinite linear',
      },
      transformOrigin: {
        'left-right': '0% 50%',
      },
    },
  },
  safelist: [
    { pattern: /bg-(info|success|danger|warning|primary|secondary|muted)-(100|200|600)/ },
    { pattern: /text-(info|success|danger|warning|primary|muted)-(600|700)/ },
    { pattern: /bg-white/ },
    { pattern: /(w|h)-(6|12|24)/ },
    { pattern: /max-w-(lg|xl|2xl)/ },
  ],
  plugins: [require('@tailwindcss/forms'), require('@tailwindcss/typography')],
  corePlugins: {
    preflight: true,
  },
}
