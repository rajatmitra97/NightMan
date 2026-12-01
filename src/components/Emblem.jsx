/* ═══════════════════════════════════════════════════════════════════
   EMBLEM — the user's chosen mark, drawn in code and tinted with their
   accent. Six original sigils; none is a winged or eared shape.
   ═══════════════════════════════════════════════════════════════════ */

const PATHS = {
  // a hanging lantern: cap, cage, flame
  lantern: (
    <>
      <path d="M38 14h24M44 14v-6h12v6" />
      <path d="M32 22h36l-4 50H36z" />
      <path d="M32 72h36M40 80h20" />
      <path d="M50 34c7 9 7 18 0 26c-7-8-7-17 0-26z" fill="currentColor" stroke="none" />
    </>
  ),
  // an arch keystone with the stones either side
  keystone: (
    <>
      <path d="M38 18h24l-6 34H44z" fill="currentColor" stroke="none" />
      <path d="M14 82c0-30 14-52 26-60M86 82c0-30-14-52-26-60" />
      <path d="M14 82h18M68 82h18" />
    </>
  ),
  // an eight-point compass star
  compass: (
    <>
      <path d="M50 8l7 35 35 7-35 7-7 35-7-35-35-7 35-7z" fill="currentColor" stroke="none" />
      <path d="M50 28l4 18 18 4-18 4-4 18-4-18-18-4 18-4z" fill="none" />
      <circle cx="50" cy="50" r="40" />
    </>
  ),
  // two watchful eyes under a brow — an owl seen head-on, no ears
  owl: (
    <>
      <path d="M16 40c10-12 58-12 68 0" />
      <circle cx="34" cy="54" r="13" />
      <circle cx="66" cy="54" r="13" />
      <circle cx="34" cy="54" r="5" fill="currentColor" stroke="none" />
      <circle cx="66" cy="54" r="5" fill="currentColor" stroke="none" />
      <path d="M50 62l-5 10h10z" fill="currentColor" stroke="none" />
    </>
  ),
  // a crescent over a horizon line
  crescent: (
    <>
      <path d="M62 14a34 34 0 1 0 0 64a27 27 0 1 1 0-64z" fill="currentColor" stroke="none" />
      <path d="M10 88h80" />
    </>
  ),
  // a single quill feather
  feather: (
    <>
      <path d="M72 10C40 22 26 50 28 86" />
      <path d="M72 10c6 26-6 50-40 62c2-24 14-46 40-62z" fill="currentColor" stroke="none" opacity="0.85" />
      <path d="M28 86l-6 6" />
    </>
  ),
}

export default function Emblem({ id = 'lantern', size = 32, color = 'currentColor', className = '', glow = false }) {
  const art = PATHS[id] || PATHS.lantern
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ color, filter: glow ? `drop-shadow(0 0 ${Math.round(size / 6)}px ${color})` : undefined }}
      fill="none"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={`${id} emblem`}
    >
      {art}
    </svg>
  )
}
