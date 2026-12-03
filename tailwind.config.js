/** @type {import('tailwindcss').Config} */
// Vigil — one calm dark theme. New code uses the plain tokens (bg, card,
// line, fg, muted, accent, danger, success). The older names (void, rule,
// bone, ash, gold, blood…) are kept as aliases onto the same palette so
// every component shares one look.
const P = {
  bg: '#0b0707',
  card: '#160d0c',
  raised: '#1f1312',
  line: '#2e1a18',
  fg: '#f3e7e4',
  muted: '#a88c87',
  accent: '#e0412f',
  accentHover: '#f05a45',
  danger: '#d62516',
  success: '#6fbf73',
}

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: P.bg,
        card: { DEFAULT: P.card, raised: P.raised },
        line: P.line,
        fg: P.fg,
        muted: P.muted,
        accent: { DEFAULT: P.accent, hover: P.accentHover },
        danger: P.danger,
        success: P.success,

        // aliases (older components)
        void: { DEFAULT: P.bg, soft: P.card, card: P.card, raised: P.raised },
        rule: { DEFAULT: P.line, soft: P.line },
        bone: { DEFAULT: P.fg, dim: '#d9c6c2' },
        ash: { DEFAULT: P.muted, dim: '#6f5a56' },
        gold: { DEFAULT: P.accent, dim: '#8a2a1f', bright: P.accentHover },
        blood: { DEFAULT: P.danger, soft: '#b51f12', dim: '#3a1210' },
        acid: { DEFAULT: P.success, soft: P.success, dim: '#2a3f2b' },
        hud: { DEFAULT: P.accent, dim: P.line },
        chaos: { DEFAULT: P.muted, dim: P.line },
        ember: P.muted,
        neon: P.accent,
        night: { navy: P.bg, cyan: P.raised, slate: P.muted, rust: P.accent, blood: P.danger },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        display: ['"Chakra Petch"', 'Inter', 'sans-serif'], // headings and big numbers only
        // older names now read as Inter
        tech: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 1px 0 rgba(255,255,255,0.03)',
        gold: 'none',
        critical: 'none',
      },
    },
  },
  plugins: [],
}
