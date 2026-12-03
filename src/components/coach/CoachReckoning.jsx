/* ═══════════════════════════════════════════════════════════════════
   THE RECKONING — end of day. From 23:30 until the night ends, if tasks
   failed tonight and Voss isn't silenced, he asks why. Writing an answer
   files it to the Journal and gives back half of tonight's failure XP.
   It opens from the same record the refund is paid from (lastFailXp), so
   every failure that cost XP today is asked about, and only those.
   ═══════════════════════════════════════════════════════════════════ */
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, todayKey, getNightEndsHour } from '../../store'
import { INTERROGATION_HOUR, INTERROGATION_MIN } from '../../constants'
import { COACH } from '../../coachLines'
import CoachPortrait from './CoachPortrait'

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

export function reckoningDue(now, { lastInterrogation, silencedDay, lastFailXp, today }) {
  const h = now.getHours()
  const past = h > INTERROGATION_HOUR || (h === INTERROGATION_HOUR && now.getMinutes() >= INTERROGATION_MIN) || h < getNightEndsHour()
  const owed = !!lastFailXp && lastFailXp.date === today && !lastFailXp.refunded
  return past && lastInterrogation !== today && silencedDay !== today && owed
}

export default function CoachReckoning() {
  const today = todayKey()
  const lastFailXp = useStore((s) => s.lastFailXp)
  const lastInterrogation = useStore((s) => s.lastInterrogation)
  const silencedDay = useStore((s) => s.coach?.silencedDay)
  const brokeToday = useStore((s) => (s.coach?.promises || []).some((p) => p.status === 'broken' && p.madeDay === today))
  const busy = useStore((s) => !!s.coachCheckin || !!s.focus)
  const submit = useStore((s) => s.submitInterrogation)
  const dismiss = useStore((s) => s.dismissInterrogation)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')

  const failsToday = lastFailXp?.date === today ? lastFailXp.count || 1 : 0

  useEffect(() => {
    const check = () => setOpen(reckoningDue(new Date(), { lastInterrogation, silencedDay, lastFailXp, today }))
    check()
    const t = setInterval(check, 60_000)
    return () => clearInterval(t)
  }, [lastInterrogation, silencedDay, lastFailXp, today])

  const mood = brokeToday ? 'fury' : 'contempt'
  const line = useMemo(() => pick(COACH.reckoning[mood]), [mood, open])

  const answer = () => {
    if (!text.trim()) return
    submit(text.trim(), failsToday)
    setText('')
    setOpen(false)
  }
  const refuse = () => {
    dismiss()
    setText('')
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && !busy && (
        <motion.div
          className="fixed inset-0 z-[9200] flex items-end justify-center bg-black/85 p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label="End of day"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="w-full max-w-[560px] rounded-2xl border border-danger/70 bg-card p-5 shadow-[0_0_40px_-8px_rgba(214,37,22,0.6)]"
          >
            <div className="flex items-start gap-4">
              <CoachPortrait mood={mood} size={88} />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold tracking-wide text-muted">VOSS · END OF DAY</div>
                <p className="mt-1 font-display text-[18px] font-semibold leading-snug text-fg">“{line}”</p>
                <p className="mt-1 text-[14px] text-muted">
                  {failsToday} {failsToday === 1 ? 'task' : 'tasks'} failed today.
                </p>
              </div>
            </div>
            <textarea
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              placeholder="Why? One honest line."
              className="mt-4 w-full resize-none rounded-xl border border-line bg-bg p-3 text-[15px] text-fg outline-none focus:border-accent"
            />
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <button type="button" onClick={refuse} className="min-h-[44px] px-3 text-[14px] text-muted hover:text-fg">
                Not now
              </button>
              <button
                type="button"
                onClick={answer}
                disabled={!text.trim()}
                className="min-h-[44px] rounded-xl bg-accent px-4 text-[14px] font-semibold text-white hover:bg-accent-hover disabled:opacity-40"
              >
                Answer · get half the XP back
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
