/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: ['class', '[data-theme]'],
  theme: {
    extend: {
      colors: {
        space: {
          darkest: 'var(--bg-color, #0d0f12)',
          dark: 'var(--panel-bg, #1a1d24)',
          border: 'var(--border, #2d3748)',
          accent: 'var(--accent, #00e5ff)',
          text: 'var(--text-main, #e2e8f0)',
          muted: 'var(--text-muted, #94a3b8)',
        }
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      }
    },
  },
  plugins: [],
}

