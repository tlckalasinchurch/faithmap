import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // FaithMap palette. Values mirror the --fm-* custom properties in
      // src/app/globals.css (a test keeps the two in step). Hex, not var(), so
      // Tailwind opacity modifiers such as bg-fm-ink/70 keep working.
      colors: {
        fm: {
          canvas: '#faf9f6',
          paper: '#ffffff',
          'paper-tint': '#f1efe9',
          border: '#e4e2dc',
          edge: '#68757f',
          ink: '#1c242b',
          'ink-secondary': '#33414c',
          'ink-muted': '#52606d',
          accent: '#0f5b63',
          'accent-hover': '#0b4a51',
          'accent-soft': '#d9ecee',
          info: '#1e40af',
          'info-hover': '#1e3a8a',
          'info-soft': '#dbeafe',
          danger: '#9f1239',
          'danger-hover': '#881337',
          'danger-soft': '#ffe4e6',
          'danger-ink': '#881337',
          warn: '#ffb703',
          'warn-soft': '#fef3c7',
          'warn-ink': '#7a4100',
          ok: '#166534',
          'ok-soft': '#dcfce7',
          // LINE sign-in plate: brand green darkened to pass AA with white text.
          line: '#007530',
          'line-hover': '#005c25',
        },
      },
      // next/font exposes the loaded face as CSS variables (src/app/layout.tsx).
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'sans-serif'],
      },
      minHeight: {
        touch: '48px',
      },
      minWidth: {
        touch: '48px',
      },
    },
  },
  plugins: [],
};

export default config;
