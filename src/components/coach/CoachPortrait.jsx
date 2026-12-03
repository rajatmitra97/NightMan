import { useState } from 'react'

const MOODS = ['neutral', 'contempt', 'fury', 'nod', 'quiet']
const asset = (p) => `${import.meta.env.BASE_URL}${p}`

// Voss's face. Falls back to a dark square with a "V" if the image fails.
export default function CoachPortrait({ mood = 'neutral', size = 84, className = '' }) {
  const m = MOODS.includes(mood) ? mood : 'neutral'
  const [broken, setBroken] = useState(false)
  const style = { width: size, height: size }
  if (broken)
    return (
      <div style={style} className={`flex shrink-0 items-center justify-center rounded-xl bg-card-raised font-display text-xl text-muted ${className}`}>
        V
      </div>
    )
  return (
    <img
      src={asset(`assets/coach/${m}.webp`)}
      alt={`Voss (${m})`}
      width={size}
      height={size}
      style={style}
      onError={() => setBroken(true)}
      className={`shrink-0 rounded-xl object-cover ${className}`}
    />
  )
}
