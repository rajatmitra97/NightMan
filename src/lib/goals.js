// Goal layer — pure progress maths. No store imports (the store imports this).
import {
  PACE_SLACK, THREAT_ORDER, RECUR, CAPACITY_WINDOW, CAPACITY_MIN_NIGHTS,
  OVERLOAD_RATIO, OVERLOAD_FLOOR, MAX_MILESTONES_PER_WEEK, ONGOING_HEADROOM,
} from '../constants'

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

// '@word' → the active goal whose title (spaces removed) starts with word.
// Shortest title wins a tie; no match → null.
export function matchGoal(word, goals) {
  const w = String(word || '').toLowerCase()
  if (!w) return null
  const squash = (t) => String(t || '').replace(/\s+/g, '').toLowerCase()
  let best = null
  for (const g of goals || []) {
    if (g.status !== 'active' || !squash(g.title).startsWith(w)) continue
    if (!best || squash(g.title).length < squash(best.title).length) best = g
  }
  return best
}

// A failed task's way back: the goal's if/then plans, and whether the stated
// cause is the obstacle the goal was set up against.
export function failureLink(goal, cause) {
  return { plans: goal?.plans || [], matchesObstacle: !!cause && goal?.obstacle?.cause === cause }
}

/* ── Realism guard ─────────────────────────────────────────────── */

// is a recurring task due tonight, given its schedule? (weekday = the NIGHT's
// weekday, so 01:00 Tuesday still checks Monday's routines)
export function dueToday(recur, days, weekday) {
  if (recur === RECUR.DAILY) return true
  // WEEKLY & CUSTOM both resolve to a set of weekdays in days[] (0=Sun..6=Sat)
  if (recur === RECUR.WEEKLY || recur === RECUR.CUSTOM)
    return (days || []).includes(weekday)
  return false
}

// Mean completions per night over the up-to-CAPACITY_WINDOW nights before
// today (>= firstNight); missing nights count 0. null if too little history.
export function capacity(completionLog, firstNight, today) {
  const byDate = new Map()
  for (const e of completionLog || []) byDate.set(e.date, (byDate.get(e.date) || 0) + (e.count || 0))
  let nights = 0
  let sum = 0
  for (let i = 1; i <= CAPACITY_WINDOW; i++) {
    const key = addDays(today, -i)
    if (key < firstNight) break
    nights++
    sum += byDate.get(key) || 0
  }
  return nights < CAPACITY_MIN_NIGHTS ? null : sum / nights
}

// Tasks that will weigh on tonight: committed own one-offs due by tonight,
// plus routines due tonight and not yet done.
export function tonightLoad(tasks, today, weekday) {
  return (tasks || []).filter((t) => {
    if (t.done || t.assignedTo || t.status === 'backlog') return false
    if (t.recur === RECUR.NONE) {
      return t.status === 'patrol' && (!t.scheduledFor || t.scheduledFor <= today)
    }
    return dueToday(t.recur, t.days, weekday) && t.lastDoneDate !== today
  })
}

export function overload(load, cap) {
  return cap !== null && load > Math.max(OVERLOAD_FLOOR, OVERLOAD_RATIO * cap)
}

export function finishSetupIssue({ deadline, milestones }, today) {
  if (!deadline) return null
  if (deadline < today) return { kind: 'past' }
  const remaining = (milestones || []).filter((m) => !m.done).length
  const weeks = Math.max(1 / 7, nightsBetween(today, deadline) / 7)
  if (remaining / weeks > MAX_MILESTONES_PER_WEEK) {
    return { kind: 'too_dense', suggest: addDays(today, Math.ceil(remaining / MAX_MILESTONES_PER_WEEK * 7)) }
  }
  return null
}

// Suggest a lower weekly target when it far outruns the last 2 full weeks.
export function ongoingTargetHint(perWeek, sector, closedTasks, firstNight, today) {
  const thisMonday = weekKeyOf(today)
  const earlier = addDays(thisMonday, -14)
  if (weekKeyOf(firstNight) > earlier) return null
  let n = 0
  for (const t of closedTasks || []) {
    if (!t.done || t.failed || t.sector !== sector || !t.closedDate) continue
    if (t.closedDate >= earlier && t.closedDate < thisMonday) n++
  }
  const recent = Math.round(n / 2)
  return perWeek > recent + ONGOING_HEADROOM ? { suggest: recent + 1 } : null
}

// One-off save migration: Detective Board cores/subs → goals/milestones, and
// task.coreId → task.goalId. Everything already happened, so it is all marked
// paid (no retroactive rewards). Old cores become paused goals awaiting a plan.
export function migrateBoard(src, today) {
  const { boardCores = [], boardSubs = [], tasks = [], closedTasks = [] } = src || {}
  const goals = boardCores.filter((c) => c && typeof c === 'object').map((core) => ({
    id: core.id,
    title: core.title,
    sector: core.sector,
    kind: 'finish',
    outcome: '',
    obstacle: { text: '', cause: null },
    plans: [],
    status: core.done ? 'done' : 'paused',
    statusAt: 0,
    createdAt: 0,
    createdDate: today,
    deadline: null,
    perWeek: null,
    needsPlan: !core.done,
    paid: true,
    weeksPaid: [],
    milestones: boardSubs
      .filter((s) => s && s.coreId === core.id)
      .map((s) => ({ id: s.id, title: s.title, done: !!s.done, doneDate: null, paid: true, viaTask: false })),
  }))
  const renameCore = (t) => {
    if (!t || typeof t !== 'object' || !('coreId' in t)) return t
    const { coreId, ...rest } = t
    return coreId ? { ...rest, goalId: coreId } : rest
  }
  return { goals, tasks: tasks.map(renameCore), closedTasks: closedTasks.map(renameCore) }
}
