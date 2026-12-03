/* TODAY — what do I do now? Next move, goals, today's list, add, later. */
import { useMemo } from 'react'
import { useStore, todayKey } from '../../store'
import { selectToday } from '../../lib/today'
import GoalsStrip from '../GoalsStrip'
import NextMove from './NextMove'
import TaskRow from './TaskRow'
import AddBar from './AddBar'
import LaterSection from './LaterSection'

export default function TodayTab() {
  const tasks = useStore((s) => s.tasks)
  const closedTasks = useStore((s) => s.closedTasks)
  const today = todayKey()
  const { pending, done } = useMemo(() => selectToday({ tasks, closedTasks }, today), [tasks, closedTasks, today])
  const total = pending.length + done.length

  return (
    <div className="space-y-5">
      <NextMove />
      <GoalsStrip />
      <section className="rounded-2xl border border-line bg-card px-3 pb-3 pt-4">
        <div className="mb-1 flex items-baseline justify-between px-1">
          <h2 className="text-[15px] font-semibold text-fg">Today</h2>
          {total > 0 && (
            <span className="text-[13px] text-muted">
              {done.length} of {total} done
            </span>
          )}
        </div>
        {total === 0 ? (
          <p className="px-1 py-3 text-[15px] text-muted">Nothing on today’s list yet.</p>
        ) : (
          <ul>
            {pending.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
            {done.map((t) => (
              <TaskRow key={t.id} task={t} done />
            ))}
          </ul>
        )}
        <div className="mt-3">
          <AddBar />
        </div>
      </section>
      <LaterSection />
    </div>
  )
}
