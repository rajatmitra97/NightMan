/* Tasks not on today's list: scheduled ahead and the backlog. Collapsed. */
import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useStore, todayKey } from '../../store'
import { selectLater } from '../../lib/today'
import TaskRow from './TaskRow'

export default function LaterSection() {
  const tasks = useStore((s) => s.tasks)
  const today = todayKey()
  const later = useMemo(() => selectLater({ tasks }, today), [tasks, today])
  const [open, setOpen] = useState(false)
  if (!later.length) return null
  return (
    <section className="rounded-2xl border border-line bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-[52px] w-full items-center justify-between px-4 text-[15px] font-medium text-fg"
      >
        <span>
          Later <span className="text-muted">· {later.length}</span>
        </span>
        <ChevronDown size={18} className={`text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="px-3 pb-2">
          {later.map((t) => (
            <TaskRow key={t.id} task={t} />
          ))}
        </ul>
      )}
    </section>
  )
}
