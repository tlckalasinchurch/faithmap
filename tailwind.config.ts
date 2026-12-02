import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // FaithMap Studio palette. Values mirror the --fm-* custom properties in
      // src/app/globals.css (a test keeps the two in step). Hex, not var(), so
      // Tailwind opacity modifiers such as bg-fm-ink/70 keep working.
      colors: {
        fm: {
          canvas: '#f0f4f8',
          paper: '#ffffff',
          'paper-tint': '#e2e8f0',
          ink: '#141413',
          'ink-secondary': '#27272a',
          'ink-muted': '#3f3f46',
          dock: '#18181b',
          lime: '#c8ff00',
          'lime-hover': '#b4eb00',
          violet: '#1d4ed8',
          'violet-hover': '#1e40af',
          'violet-soft': '#dbeafe',
          coral: '#be123c',
          'coral-hover': '#9f1239',
          'coral-soft': '#ffe4e6',
          'coral-ink': '#881337',
          amber: '#ffb703',
          'amber-soft': '#fef3c7',
          'amber-ink': '#b45309',
          emerald: '#047857',
          'emerald-soft': '#d1fae5',
          // LINE sign-in plate: brand green darkened to pass AA with white text.
          line: '#007530',
          'line-hover': '#005c25',
        },
      },
      boxShadow: {
        fm: '4px 4px 0px #141413',
        'fm-sm': '2px 2px 0px #141413',
        'fm-lg': '6px 6px 0px #141413',
        'fm-violet': '4px 4px 0px #1d4ed8',
      },
      // next/font exposes the loaded faces as CSS variables (src/app/layout.tsx).
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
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
