const colors = require('tailwindcss/colors')
const plugin = require('tailwindcss/plugin')
const { spacing } = require('tailwindcss/defaultTheme')

// Die Grundschrift ist 14px groß. Abstände zählen trotzdem in Schritten von 4px, wie im Entwurf.
const spacingInPx = Object.fromEntries(
  Object.entries(spacing).map(([name, value]) => [name, value.endsWith('rem') ? `${parseFloat(value) * 16}px` : value])
)

// Öffentliche Seiten setzen `--primary-…` nach ihrer Farbwelt, siehe `assets/farbwelten-formular.css`. Sonst bleibt es grün.
const grundfarbe = Object.fromEntries(
  Object.entries(colors.green).map(([stufe, hex]) => {
    const kanaele = [1, 3, 5].map((stelle) => parseInt(hex.slice(stelle, stelle + 2), 16)).join(' ')
    return [stufe, `rgb(var(--primary-${stufe}, ${kanaele}) / <alpha-value>)`]
  })
)

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Die öffentlichen Seiten haben keine dunkle Ansicht, dort steht die Klasse `hell`
  darkMode: ['variant', '&:is(.dark *):not(:where(.hell, .hell *))'],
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
      mono: ['"Inconsolata", monospace'],
    },
    extend: {
      fontSize: {
        xs: ['12px', '16px'],
        sm: ['13px', '18px'],
        base: ['14px', '20px'],
        lg: ['16px', '24px'],
        xl: ['18px', '26px'],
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
        primary: grundfarbe,
        secondary: grundfarbe,
        muted: colors.gray,
        gray: colors.slate,
        // Farben der Farbwelt, siehe `assets/farbwelten.css`
        fw: {
          himmel: 'var(--sk1)',
          'himmel-unten': 'var(--sk2)',
          titel: 'var(--ink)',
          untertitel: 'var(--hs)',
          'kopf-knopf': 'var(--hb)',
          'kopf-knopftext': 'var(--hbt)',
          knopf: 'var(--btn)',
          dunkel: 'var(--dk)',
          'dunkel-text': 'var(--dkm)',
          'dunkel-linie': 'var(--dkl)',
          'dunkel-symbol': 'var(--ak)',
          hell: 'var(--li)',
        },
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
        // Detailseite oder Formular, ab 1536px im Verhältnis 2 zu 1
        detail: 'var(--detailspalten, minmax(0, 1fr) 360px)',
        // Formular mit Vorschau, die 400px braucht
        vorschau: 'var(--detailspalten, minmax(0, 1fr) 400px)',
        // Einstellungen links, große Vorschau rechts
        gestaltung: 'var(--gestaltungsspalten, minmax(0, 3fr) minmax(0, 4fr))',
        // Tabelle oder Plan mit schmaler rechter Spalte
        seitenspalte: 'var(--seitenspalte, minmax(0, 1fr) 360px)',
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
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
    plugin(({ addVariant }) => {
      // Breite der öffentlichen Seite statt der des Fensters, sonst stimmt ihre Vorschau in der Verwaltung nicht
      addVariant('seite-tablet', '@container seite (min-width: 768px) and (max-width: 1100px)')
      addVariant('seite-mobil', '@container seite (max-width: 767.98px)')
    }),
  ],
  corePlugins: {
    preflight: true,
  },
}
