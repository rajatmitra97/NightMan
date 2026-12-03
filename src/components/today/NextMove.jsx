/* The one thing to do now: the most urgent pending task and three buttons. */
import { useMemo } from 'react'
import { Play, Check, Clock } from 'lucide-react'
import { useStore, todayKey } from '../../store'
import { selectNextMove } from '../../lib/today'
import { isOverdue } from '../../lib/coach'
import { findGoal } from '../../lib/goals'

export default function NextMove() {
  const tasks = useStore((s) => s.tasks)
  const goals = useStore((s) => s.goals)
  const startFocus = useStore((s) => s.startFocus)
  const completeTask = useStore((s) => s.completeTask)
  const deferTask = useStore((s) => s.deferTask)
  const today = todayKey()
  const task = useMemo(() => selectNextMove({ tasks }, today), [tasks, today])
  const goal = task?.goalId ? findGoal(goals, task.goalId) : null

  if (!task)
    return (
      <section className="rounded-2xl border border-line bg-card p-5">
        <div className="text-[13px] font-medium text-muted">Your next move</div>
        <p className="mt-1 text-[17px] text-fg">Nothing left for today. Add a task, or plan tomorrow.</p>
      </section>
    )

  const late = isOverdue(task, today)
  return (
    <section className={`rounded-2xl border bg-card p-5 ${late ? 'border-danger/70' : 'border-accent/60'}`}>
      <div className="flex items-center justify-between gap-2 text-[13px] font-medium text-muted">
        <span>Your next move</span>
        {late && <span className="rounded-full bg-danger/15 px-2.5 py-0.5 text-[12px] font-semibold text-danger">Overdue</span>}
      </div>
      {goal && <div className="mt-2 text-[13px] text-muted">for goal: {goal.title}</div>}
      <h2 className="mt-1 break-words font-display text-[24px] font-semibold leading-tight text-fg">{task.title}</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => startFocus(task.id)}
          className="flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-semibold text-white transition-colors duration-150 hover:bg-accent-hover"
        >
          <Play size={16} /> Start now
        </button>
        <button
          type="button"
          onClick={() => completeTask(task.id)}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-card-raised px-4 text-[15px] font-medium text-fg hover:border-muted"
        >
          <Check size={16} /> Done
        </button>
        <button
          type="button"
          onClick={() => deferTask(task.id)}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-line px-4 text-[15px] font-medium text-muted hover:text-fg"
        >
          <Clock size={16} /> Later
        </button>
      </div>
    </section>
  )
}
