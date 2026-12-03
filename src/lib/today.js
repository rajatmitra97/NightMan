/* What the Today screen shows. Pure selectors over a store snapshot. */
import { RECUR } from '../constants'
import { pendingToday, isOverdue } from './coach'
import { sortByThreat } from './tasks'

// Overdue first (most urgent of those), then the most urgent of tonight's.
export function selectNextMove(st, today) {
  const pending = pendingToday(st, today)
  if (!pending.length) return null
  const overdue = pending.filter((t) => isOverdue(t, today))
  return sortByThreat(overdue.length ? overdue : pending)[0]
}

// Tonight's list: pending (overdue first, then by threat) and done tonight.
export function selectToday(st, today) {
  const pending = pendingToday(st, today)
  const overdue = sortByThreat(pending.filter((t) => isOverdue(t, today)))
  const rest = sortByThreat(pending.filter((t) => !isOverdue(t, today)))
  const closedDone = (st.closedTasks || []).filter((c) => c.done && !c.failed && c.closedDate === today)
  // routines complete in place; their archived copies would double-count
  const routineDone = (st.tasks || []).filter((t) => t.recur !== RECUR.NONE && t.done && t.lastDoneDate === today)
  const routineIds = new Set(routineDone.map((t) => t.id))
  const done = [...routineDone, ...closedDone.filter((c) => !routineIds.has(c.srcId))].sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0))
  return { pending: [...overdue, ...rest], done }
}

// Off tonight's list: future-scheduled (soonest first), then the backlog.
export function selectLater(st, today) {
  const open = (st.tasks || []).filter((t) => !t.done)
  const future = open
    .filter((t) => t.status !== 'backlog' && t.scheduledFor && t.scheduledFor > today)
    .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor))
  const backlog = sortByThreat(open.filter((t) => t.status === 'backlog'))
  return [...future, ...backlog]
}
