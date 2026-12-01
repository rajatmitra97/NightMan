/* ═══════════════════════════════════════════════════════════════════
   GOALS STRIP — Mission Control row: up to 3 compact active goals, or a
   single call to action when there are none.
   ═══════════════════════════════════════════════════════════════════ */
import { useMemo } from 'react'
import { useStore, activeGoals } from '../store'
import GoalCard from './GoalCard'

export default function GoalsStrip() {
  const goals = useStore((s) => s.goals)
  const openWizard = useStore((s) => s.openWizard)
  const setTab = useStore((s) => s.setTab)

  const active = useMemo(() => activeGoals({ goals }).slice(0, 3), [goals])
  const hasPaused = useMemo(() => (goals || []).some((g) => g.status === 'paused'), [goals])

  if (active.length === 0) {
    return (
      <div className="col-span-12 flex flex-wrap items-center gap-3 border border-rule bg-void/60 px-4 py-3">
        <button type="button" className="btn-hud" onClick={() => openWizard()}>
          Set your first goal (2 min)
        </button>
        {hasPaused && (
          <button
            type="button"
            className="font-display text-[12px] uppercase tracking-[0.2em] text-ash hover:text-bone"
            onClick={() => setTab('goals')}
          >
            or activate a paused goal
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="col-span-12 grid gap-3 md:grid-cols-3">
      {active.map((g) => (
        <GoalCard key={g.id} goal={g} compact />
      ))}
    </div>
  )
}
