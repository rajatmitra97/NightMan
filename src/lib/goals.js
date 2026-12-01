// Goal layer — pure progress maths. No store imports (the store imports this).
import { PACE_SLACK, THREAT_ORDER } from '../constants'

const DAY_MS = 86400000

// 'YYYY-MM-DD' → Date at local midnight (never new Date('YYYY-MM-DD'), which is UTC).
export function keyToLocalDate(key) {
  const [y, m, d] = String(key).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

function dateToKey(date) {
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

// b − a in whole nights (rounded, so DST shifts don't leave fractions).
export function nightsBetween(a, b) {
  return Math.round((keyToLocalDate(b) - keyToLocalDate(a)) / DAY_MS)
}

// Monday key of the Monday–Sunday week containing this night.
export function weekKeyOf(key) {
  const d = keyToLocalDate(key)
  const sinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - sinceMonday)
  return dateToKey(d)
}

function addDays(key, n) {
  const d = keyToLocalDate(key)
  d.setDate(d.getDate() + n)
  return dateToKey(d)
}

export function finishProgress(goal, today) {
  const milestones = goal.milestones || []
  const total = milestones.length
  const done = milestones.filter((m) => m.done).length
  const fraction = total ? done / total : null
  let expected
  if (!goal.deadline) expected = null
  else if (goal.deadline <= goal.createdDate) expected = 1
  else {
    const span = Math.max(1, nightsBetween(goal.createdDate, goal.deadline))
    expected = Math.min(1, Math.max(0, nightsBetween(goal.createdDate, today) / span))
  }
  let state
  if (!total) state = 'no_milestones'
  else if (!goal.deadline) state = 'no_deadline'
  else if (today > goal.deadline && done < total) state = 'overdue'
  else if (fraction < expected - PACE_SLACK) state = 'behind'
  else state = 'on_track'
  return { done, total, fraction, expected, state }
}

export function ongoingProgress(goal, closedTasks, today) {
  const target = goal.perWeek
  const counts = new Map()
  for (const t of closedTasks || []) {
    if (t.goalId !== goal.id || !t.done || t.failed || !t.closedDate) continue
    const wk = weekKeyOf(t.closedDate)
    counts.set(wk, (counts.get(wk) || 0) + 1)
  }
  const thisWeekKey = weekKeyOf(today)
  const firstWeek = weekKeyOf(goal.createdDate)
  let met = 0
  let of = 0
  for (let i = 1; i <= 4; i++) {
    const wk = addDays(thisWeekKey, -7 * i)
    if (wk < firstWeek) break
    of++
    if ((counts.get(wk) || 0) >= target) met++
  }
  return { thisWeek: counts.get(thisWeekKey) || 0, target, consistency: { met, of } }
}

export function nextAction(goal, tasks, today) {
  const rank = (t) => {
    const i = THREAT_ORDER.indexOf(t.threat)
    return i < 0 ? THREAT_ORDER.length : i
  }
  const open = (tasks || [])
    .filter((t) => t.goalId === goal.id && !t.done)
    .sort(
      (a, b) =>
        (a.status === 'backlog') - (b.status === 'backlog') ||
        (b.scheduledFor === today) - (a.scheduledFor === today) ||
        rank(a) - rank(b) ||
        (a.createdAt || 0) - (b.createdAt || 0),
    )
  if (open.length) return { kind: 'task', task: open[0] }
  const milestone = (goal.milestones || []).find((m) => !m.done)
  if (milestone) return { kind: 'milestone', milestone }
  return { kind: 'none' }
}

export function findGoal(goals, id) {
  return (goals || []).find((g) => g.id === id) || null
}
