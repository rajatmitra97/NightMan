/* ═══════════════════════════════════════════════════════════════════
   WHO ARE YOU TRAINING TO BECOME? — the one-time alter-ego step.
   Shows once for every save (new or migrated) and any time the user
   clicks their emblem. Skipping keeps the defaults; nothing is blocked.
   ═══════════════════════════════════════════════════════════════════ */
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, shouldOnboard } from '../store'
import { EMBLEMS, ACCENTS, IDENTITY_NAME_MAX } from '../constants'
import Emblem from './Emblem'
import Panel from './Panel'

export default function IdentityModal({ ready }) {
  const open = useStore((s) => s.identityOpen)
  const firstTime = useStore((s) => shouldOnboard(s))
  const show = open || (ready && firstTime)
  return <AnimatePresence>{show && <IdentityPanel key="identity" firstTime={firstTime} />}</AnimatePresence>
}

function IdentityPanel({ firstTime }) {
  const identity = useStore((s) => s.identity)
  const setIdentity = useStore((s) => s.setIdentity)
  const skipIdentity = useStore((s) => s.skipIdentity)
  const closeIdentity = useStore((s) => s.closeIdentity)
  const [name, setName] = useState(identity.name)
  const [emblem, setEmblem] = useState(identity.emblem)
  const [accent, setAccent] = useState(identity.accent)
  const [error, setError] = useState(null)

  // Esc: a first-timer skips (defaults kept); otherwise just close.
  const dismiss = firstTime ? skipIdentity : closeIdentity
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') dismiss() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dismiss])

  const save = () => {
    const r = setIdentity({ name, emblem, accent })
    if (!r.ok) setError(r.reason === 'name' ? `Pick a name of 2 to ${IDENTITY_NAME_MAX} characters.` : 'Pick an emblem and a colour.')
  }

  return (
    <motion.div
      className="fixed inset-0 z-[9350] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-void/90 backdrop-blur-md" onClick={dismiss} />
      <motion.div
        initial={{ scale: 0.94, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        role="dialog"
        aria-modal="true"
        aria-label="Choose your alter ego"
        className="glass hud-corners relative z-10 w-full max-w-lg p-6"
      >
        <div className="flex items-center gap-4">
          <Emblem id={emblem} color={accent} size={56} glow />
          <div>
            <div className="font-display text-[11px] tracking-[0.3em] text-ash">THE KEEPER ASKS</div>
            <h2 className="font-serif text-[22px] italic text-bone">Who are you training to become?</h2>
          </div>
        </div>

        <label className="mt-5 block font-display text-[11px] tracking-[0.25em] text-ash" htmlFor="alter-name">
          YOUR ALTER EGO
        </label>
        <input
          id="alter-name"
          className="field mt-1 w-full"
          autoFocus
          value={name}
          maxLength={IDENTITY_NAME_MAX}
          onChange={(e) => { setError(null); setName(e.target.value) }}
          onKeyDown={(e) => { if (e.key === 'Enter') save() }}
          placeholder="e.g. The Vigilant"
        />

        <div className="mt-4 font-display text-[11px] tracking-[0.25em] text-ash">EMBLEM</div>
        <div className="mt-2 grid grid-cols-6 gap-2">
          {EMBLEMS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setEmblem(id)}
              aria-pressed={emblem === id}
              title={id}
              className={`flex aspect-square items-center justify-center rounded-sm border ${emblem === id ? 'border-gold bg-gold/10' : 'border-rule hover:border-ash'}`}
            >
              <Emblem id={id} color={emblem === id ? accent : '#9c8d8a'} size={34} />
            </button>
          ))}
        </div>

        <div className="mt-4 font-display text-[11px] tracking-[0.25em] text-ash">COLOUR</div>
        <div className="mt-2 flex gap-3">
          {ACCENTS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setAccent(c)}
              aria-pressed={accent === c}
              aria-label={`colour ${c}`}
              className={`h-8 w-8 rounded-full border-2 ${accent === c ? 'border-bone' : 'border-transparent'}`}
              style={{ background: c }}
            />
          ))}
        </div>

        {error && <div className="mt-3 text-[13px] text-blood">{error}</div>}

        <div className="mt-6 flex items-center justify-between gap-3">
          <button type="button" className="font-display text-[11px] tracking-[0.2em] text-ash hover:text-bone" onClick={dismiss}>
            {firstTime ? 'SKIP, USE DEFAULTS' : 'CANCEL'}
          </button>
          <button type="button" className="btn-gold" onClick={save}>Save</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// The Lair's way back to the choice: shows the current alter ego and reopens the step.
export function AlterEgoCard() {
  const me = useStore((s) => s.identity)
  const openIdentity = useStore((s) => s.openIdentity)
  return (
    <Panel label="ALTER EGO" title={me.name} className="col-span-12 md:col-span-4" instruction="// WHO YOU ARE TRAINING TO BECOME">
      <div className="flex items-center gap-4">
        <Emblem id={me.emblem} color={me.accent} size={48} glow />
        <button type="button" className="btn-hud" onClick={openIdentity}>Change alter ego</button>
      </div>
    </Panel>
  )
}
