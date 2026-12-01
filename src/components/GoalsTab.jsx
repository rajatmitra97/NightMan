/* ═══════════════════════════════════════════════════════════════════
   GOALS TAB — active goals (max GOAL_CAP) plus collapsible Paused,
   Done and Dropped sections.
   ═══════════════════════════════════════════════════════════════════ */
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { GOAL_CAP } from '../constants'
import Panel from './Panel'
import GoalCard from './GoalCard'

function Section({ title, goals, open, onToggle }) {
  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={onToggle}
        className="font-display text-[13px] uppercase tracking-[0.25em] text-ash hover:text-bone"
        aria-expanded={open}
      >
        {open ? '▾' : '▸'} {title} ({goals.length})
      </button>
      {open && (
        <div className="mt-2 space-y-3">
          {goals.length === 0 && <p className="font-mono text-[13px] text-ash">Nothing here.</p>}
          {goals.map((g) => <GoalCard key={g.id} goal={g} />)}
        </div>
      )}
    </div>
  )
}

export default function GoalsTab() {
  const allGoals = useStore((s) => s.goals)
  const openWizard = useStore((s) => s.openWizard)
  const [open, setOpen] = useState({ paused: true, done: false, dropped: false })

  const by = useMemo(() => {
    const pick = (st) => (allGoals || []).filter((g) => g.status === st)
    return { active: pick('active'), paused: pick('paused'), done: pick('done'), dropped: pick('dropped') }
  }, [allGoals])

  const atCap = by.active.length >= GOAL_CAP
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }))

  return (
    <Panel
      label="GOALS"
      title="Goals"
      instruction="why · plan · progress"
      right={`${by.active.length}/${GOAL_CAP} active`}
      className="col-span-12"
    >
      <div className="space-y-3">
        {by.active.length === 0 && (
          <p className="font-mono text-[13px] text-ash">No active goals. Start one, or activate a paused goal.</p>
        )}
        {by.active.map((g) => <GoalCard key={g.id} goal={g} />)}
      </div>
      <div className="mt-3">
        <button
          type="button"
          className="btn-gold disabled:cursor-not-allowed disabled:opacity-40"
          disabled={atCap}
          title={atCap ? `${GOAL_CAP} active is the limit. Pause one first.` : undefined}
          onClick={() => openWizard()}
        >
          + New goal
        </button>
      </div>
      <Section title="Paused" goals={by.paused} open={open.paused} onToggle={() => toggle('paused')} />
      <Section title="Done" goals={by.done} open={open.done} onToggle={() => toggle('done')} />
      <Section title="Dropped" goals={by.dropped} open={open.dropped} onToggle={() => toggle('dropped')} />
    </Panel>
  )
}
