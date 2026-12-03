/* One task on one line. Tap the circle to finish it; tap the title to open
   it inline (rename, start focus, later, delete). */
import { useState } from 'react'
import { Check, Play, Clock, Trash2, Repeat } from 'lucide-react'
import { useStore, todayKey, abandonCost } from '../../store'
import { isOverdue } from '../../lib/coach'
import { findGoal } from '../../lib/goals'
import { RECUR } from '../../constants'

const dayLabel = (key, today) => {
  if (!key) return null
  const d = new Date(`${key}T00:00:00`)
  const t = new Date(`${today}T00:00:00`)
  const diff = Math.round((d - t) / 86400000)
  if (diff === 1) return 'tomorrow'
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

export default function TaskRow({ task, done = false }) {
  const goals = useStore((s) => s.goals)
  const complete = useStore((s) => s.completeTask)
  const update = useStore((s) => s.updateTask)
  const remove = useStore((s) => s.deleteTask)
  const startFocus = useStore((s) => s.startFocus)
  const deferTask = useStore((s) => s.deferTask)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // what deleting would cost, read when asked (not a subscription)
  const cost = confirmDelete ? abandonCost(useStore.getState(), task) : null

  const today = todayKey()
  const goal = task.goalId ? findGoal(goals, task.goalId) : null
  const late = !done && isOverdue(task, today)
  const routine = task.recur && task.recur !== RECUR.NONE
  const tag = done
    ? 'done'
    : late
      ? 'overdue'
      : task.status === 'backlog'
        ? 'backlog'
        : task.scheduledFor && task.scheduledFor > today
          ? dayLabel(task.scheduledFor, today)
          : null

  const saveTitle = () => {
    const v = title.trim()
    if (v && v !== task.title) update(task.id, { title: v })
    else setTitle(task.title)
  }

  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex min-h-[52px] items-center gap-3 py-1.5">
        {done ? (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center text-success" aria-label="Done">
            <Check size={18} />
          </span>
        ) : (
          <button
            type="button"
            onClick={() => complete(task.id)}
            aria-label={`Mark ${task.title} done`}
            className="group flex h-11 w-11 shrink-0 items-center justify-center"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-muted transition-colors group-hover:border-success">
              <Check size={13} className="text-success opacity-0 group-hover:opacity-100" />
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={() => !done && setOpen((o) => !o)}
          className={`min-w-0 flex-1 py-1 text-left ${done ? 'cursor-default' : ''}`}
          aria-expanded={open}
        >
          <span className={`block break-words text-[15px] leading-snug ${done ? 'text-muted line-through' : 'text-fg'}`}>
            {task.title}
            {routine && <Repeat size={12} className="ml-1.5 inline align-[-1px] text-muted" aria-label="routine" />}
          </span>
          {goal && <span className="block truncate text-[12px] text-muted">{goal.title}</span>}
        </button>
        {tag && (
          <span className={`shrink-0 text-[12px] font-medium ${late ? 'text-danger' : 'text-muted'}`}>{tag}</span>
        )}
      </div>

      {open && !done && (
        <div className="mb-3 ml-14 space-y-3 rounded-xl bg-card-raised p-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label="Task title"
            className="min-h-[44px] w-full rounded-lg border border-line bg-bg px-3 text-[15px] text-fg outline-none focus:border-accent"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => startFocus(task.id)} className="flex min-h-[44px] items-center gap-1.5 rounded-lg bg-accent px-3 text-[14px] font-medium text-white hover:bg-accent-hover">
              <Play size={14} /> Focus
            </button>
            <button type="button" onClick={() => { deferTask(task.id); setOpen(false) }} className="flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line px-3 text-[14px] text-fg hover:border-muted">
              <Clock size={14} /> Later
            </button>
            {!confirmDelete ? (
              <button type="button" onClick={() => setConfirmDelete(true)} className="ml-auto flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-[14px] text-muted hover:text-danger">
                <Trash2 size={14} /> Delete
              </button>
            ) : (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-muted">{cost?.free ? 'Delete for free?' : `Costs ${cost?.xp} XP. Delete?`}</span>
                <button type="button" onClick={() => remove(task.id)} className="min-h-[44px] rounded-lg bg-danger px-3 text-[14px] font-medium text-white">
                  Delete
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-[44px] px-2 text-[14px] text-muted">
                  Keep
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  )
}
