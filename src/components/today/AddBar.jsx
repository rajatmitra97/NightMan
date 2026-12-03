/* Add a task: one text box with the quick parser (#area !priority tomorrow
   daily every mon wed @goal). Enter adds; Ctrl/Cmd+K focuses it. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, HelpCircle } from 'lucide-react'
import { useStore, parseIntel, activeGoals } from '../../store'
import { RECUR } from '../../constants'

export default function AddBar() {
  const addTask = useStore((s) => s.addTask)
  const goals = useStore((s) => s.goals)
  const active = useMemo(() => activeGoals({ goals }), [goals])
  const [raw, setRaw] = useState('')
  const [hint, setHint] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const submit = (e) => {
    e.preventDefault()
    const p = parseIntel(raw, active)
    if (!p.title) return
    addTask({
      title: p.title,
      sector: p.sector || 'mind',
      threat: p.threat || 'MEDIUM',
      recur: p.recur || RECUR.NONE,
      days: p.days || [],
      schedule: p.schedule,
      prep: p.prep,
      goalId: p.goalId,
    })
    setRaw('')
  }

  return (
    <div>
      <form onSubmit={submit} className="flex items-center gap-2 rounded-xl border border-line bg-card px-2 focus-within:border-accent">
        <Plus size={18} className="ml-1 shrink-0 text-muted" />
        <input
          ref={ref}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder="Add a task…"
          aria-label="Add a task"
          className="min-h-[48px] min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-muted"
        />
        <button
          type="button"
          onClick={() => setHint((h) => !h)}
          aria-label="How to write a task"
          aria-expanded={hint}
          className="flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-fg"
        >
          <HelpCircle size={18} />
        </button>
      </form>
      {hint && (
        <p className="mt-2 px-1 text-[13px] leading-relaxed text-muted">
          Shortcuts: <code className="text-fg">#body</code> life area · <code className="text-fg">!high</code> priority ·{' '}
          <code className="text-fg">tomorrow</code> · <code className="text-fg">daily</code> ·{' '}
          <code className="text-fg">every mon wed</code> · <code className="text-fg">@goal</code> link to a goal. Ctrl/⌘ K jumps here.
        </p>
      )}
    </div>
  )
}
