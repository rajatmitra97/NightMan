// Neutral goal selector. value null ↔ an errand (no goal).
import { useMemo } from 'react'
import { useStore, activeGoals } from '../store'

export default function GoalPicker({ value = null, onChange, className = '' }) {
  const goals = useStore((s) => s.goals)
  // derive here — a selector returning a fresh filtered array would loop
  const active = useMemo(() => activeGoals({ goals }), [goals])
  // keep a currently-linked goal visible even if it has since been paused
  const linked = value && !active.some((g) => g.id === value) ? (goals || []).find((g) => g.id === value) : null
  return (
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value || null)}
      className={`field ${className}`}
      aria-label="Goal"
    >
      <option value="">No goal (errand)</option>
      {linked && <option value={linked.id}>{linked.title}</option>}
      {active.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
    </select>
  )
}
