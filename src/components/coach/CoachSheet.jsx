/* ═══════════════════════════════════════════════════════════════════
   VOSS CHECKS IN — the pop-up (approved mockup B). A bottom sheet over a
   scrim: his face, his line, four answers, and "I'm not okay today".
   It cannot be dismissed: you answer. Each answer shows his reaction for
   a moment before the sheet closes.
   ═══════════════════════════════════════════════════════════════════ */
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore, todayKey, checkinVars, shouldOnboard } from '../../store'
import { pendingToday, fillLine } from '../../lib/coach'
import { COACH } from '../../coachLines'
import CoachPortrait from './CoachPortrait'

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const REPLY_MS = 1200
const MIN = 60_000

const openingMood = (ci) => (ci.fury ? 'fury' : ci.trigger === 'idle' ? 'neutral' : 'contempt')
const timeLabel = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function slackChips(now = Date.now()) {
  const chips = [
    { label: 'In 30 min', dueAt: now + 30 * MIN },
    { label: 'In 1 hour', dueAt: now + 60 * MIN },
  ]
  const tonight = new Date(now)
  tonight.setHours(20, 0, 0, 0)
  if (tonight.getTime() - now > 60 * MIN) chips.push({ label: 'Tonight, 20:00', dueAt: tonight.getTime() })
  else chips.push({ label: 'In 2 hours', dueAt: now + 120 * MIN })
  return chips
}

function Answer({ children, primary, ...rest }) {
  return (
    <button
      type="button"
      className={`min-h-[44px] rounded-xl border px-3 py-2.5 text-[14px] font-medium transition-colors duration-150 ${
        primary
          ? 'border-accent bg-accent text-white hover:bg-accent-hover'
          : 'border-line bg-card-raised text-fg hover:border-muted'
      }`}
      {...rest}
    >
      {children}
    </button>
  )
}

export default function CoachSheet() {
  const checkin = useStore((s) => s.coachCheckin)
  const deferred = useStore((s) => !!s.wizard || !!s.identityOpen || shouldOnboard(s))
  const answer = useStore((s) => s.coachAnswer)
  const prove = useStore((s) => s.coachProve)
  const silence = useStore((s) => s.coachSilence)
  const tasks = useStore((s) => s.tasks)
  const closedTasks = useStore((s) => s.closedTasks)
  const vars = useMemo(
    () => (checkin ? checkinVars({ tasks, closedTasks }, checkin, checkin.at) : null),
    [checkin, tasks, closedTasks]
  )
  const others = useMemo(
    () => (checkin ? pendingToday({ tasks }, todayKey()).filter((t) => t.id !== checkin.taskId).slice(0, 6) : []),
    [checkin, tasks]
  )

  const [stage, setStage] = useState('ask') // ask | slacking | moreImportant | prove
  const [reply, setReply] = useState(null) // { mood, line } shown briefly before closing
  const [text, setText] = useState('')
  const frozen = useRef(null) // the check-in as it was, kept while his reply shows
  const timer = useRef(null)

  // a new check-in starts fresh
  useEffect(() => {
    if (checkin) {
      frozen.current = { checkin, vars }
      setStage(checkin.proveIt ? 'prove' : 'ask')
      setText('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkin?.at])
  useEffect(() => () => clearTimeout(timer.current), [])

  const opening = useMemo(() => {
    if (!checkin) return ''
    const pool = checkin.fury ? COACH.checkin.promiseBroken[checkin.fury.kind] || COACH.checkin.overdue : COACH.checkin[checkin.trigger] || COACH.checkin.overdue
    return pick(pool)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkin?.at])
  const stageLines = useMemo(
    () => ({ slacking: `${pick(COACH.reply.slacking)} ${pick(COACH.reply.slackingWhen)}`, moreImportant: pick(COACH.reply.moreImportant), prove: pick(COACH.reply.proveIt) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [checkin?.at]
  )

  const react = (mood, pool, ms = REPLY_MS) => {
    setReply({ mood, line: pick(pool) })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setReply(null), ms)
  }

  const onStarting = () => { if (answer('starting').ok) react('neutral', COACH.reply.starting) }
  const onDone = () => {
    const r = answer('done')
    if (r.ok && r.proveIt) setStage('prove')
    else if (r.ok) react('nod', COACH.reply.done)
  }
  const onSlackAt = (dueAt) => { if (answer('slacking', { dueAt }).ok) react('contempt', COACH.reply.promised) }
  const onOther = (payload) => { if (answer('moreImportant', payload).ok) react('contempt', COACH.reply.promised) }
  const onProve = () => {
    if (!text.trim()) return
    prove(text.trim())
    react('nod', COACH.reply.done)
  }
  const onNotOkay = () => { silence(); react('quiet', COACH.reply.notOkay, 1800) }

  const showAsk = !!checkin && !reply && !deferred
  const visible = showAsk || !!reply
  const ci = checkin || frozen.current?.checkin
  // the line keeps naming the task even after "done" removes it
  const v = (ci && frozen.current && frozen.current.checkin.at === ci.at ? frozen.current.vars : vars) || {}

  let mood = reply ? reply.mood : ci ? openingMood(ci) : 'neutral'
  let line = reply ? reply.line : fillLine(opening, v)
  if (!reply && stage !== 'ask') {
    mood = 'contempt'
    line = fillLine(stageLines[stage], v)
  }

  return (
    <AnimatePresence>
      {visible && ci && (
        <motion.div
          key="coach-sheet"
          className="fixed inset-0 z-[9300] flex items-end justify-center bg-black/80 p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label="Voss checks in"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="w-full max-w-[560px] rounded-2xl border border-danger/70 bg-card p-4 shadow-[0_0_40px_-8px_rgba(214,37,22,0.6)] sm:p-5"
          >
            <div className="flex items-start gap-4">
              <CoachPortrait mood={mood} size={88} />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold tracking-wide text-muted">
                  VOSS · {timeLabel(ci.at || Date.now())}
                </div>
                <p className="mt-1 font-display text-[18px] font-semibold leading-snug text-fg" aria-live="polite">
                  “{line}”
                </p>
              </div>
            </div>

            {!reply && stage === 'ask' && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Answer primary autoFocus onClick={onStarting}>Starting now</Answer>
                  <Answer onClick={onDone}>Already done</Answer>
                  <Answer onClick={() => setStage('slacking')}>I was slacking</Answer>
                  <Answer onClick={() => setStage('moreImportant')}>Something more important came up</Answer>
                </div>
                <button type="button" onClick={onNotOkay} className="mx-auto mt-3 block min-h-[44px] px-3 text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline">
                  I'm not okay today
                </button>
              </>
            )}

            {!reply && stage === 'slacking' && (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {slackChips().map((c) => (
                  <Answer key={c.label} onClick={() => onSlackAt(c.dueAt)}>{c.label}</Answer>
                ))}
              </div>
            )}

            {!reply && stage === 'moreImportant' && (
              <div className="mt-4 space-y-2">
                {others.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onOther({ taskId: t.id })}
                    className="block min-h-[44px] w-full rounded-xl border border-line bg-card-raised px-3 py-2.5 text-left text-[14px] text-fg hover:border-muted"
                  >
                    {t.title}
                  </button>
                ))}
                <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onOther({ text: text.trim() }) }} className="flex gap-2">
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Something not in here…"
                    className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-[15px] text-fg outline-none focus:border-accent"
                  />
                  <Answer primary type="submit" disabled={!text.trim()}>Tell him</Answer>
                </form>
              </div>
            )}

            {!reply && stage === 'prove' && (
              <form onSubmit={(e) => { e.preventDefault(); onProve() }} className="mt-4 flex gap-2">
                <input
                  autoFocus
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="What did you actually do?"
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-[15px] text-fg outline-none focus:border-accent"
                />
                <Answer primary type="submit" disabled={!text.trim()}>Prove it</Answer>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
