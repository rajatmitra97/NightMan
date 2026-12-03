/* ═══════════════════════════════════════════════════════════════════
   THE COACH — pure decisions. When Voss checks in, about which task, and
   how promises made to him are judged. No store access; the store calls
   these with its state, the current time and the night key.
   ═══════════════════════════════════════════════════════════════════ */
import {
  RECUR,
  COACH_MAX_PER_DAY,
  COACH_GAP_MS,
  COACH_START_HOUR,
  COACH_END_HOUR,
  COACH_IDLE_MS,
} from '../constants'
import { dueToday } from './goals'
import { sortByThreat } from './tasks'

const weekdayOf = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}
const handedOff = (t, today) => !!(t.assignedTo && t.followUpOn && t.followUpOn >= today)

// A one-off due before tonight and still open.
export const isOverdue = (t, today) =>
  t.recur === RECUR.NONE && t.status !== 'backlog' && !t.done && !handedOff(t, today) &&
  (t.scheduledFor || t.createdDate || today) < today

// Everything open that belongs to tonight: overdue and due one-offs, and
// routines due tonight and not yet done. Excludes backlog, future-scheduled,
// and anything deferred with "Later" tonight.
export function pendingToday(st, today) {
  const wd = weekdayOf(today)
  return (st.tasks || []).filter((t) => {
    if (t.done || t.status === 'backlog' || t.skippedOn === today) return false
    if (t.recur !== RECUR.NONE) return dueToday(t.recur, t.days, wd)
    return (t.scheduledFor || t.createdDate || today) <= today
  })
}

// Was this task finished? (One-offs leave `tasks` and get a done copy in
// `closedTasks`; routines stay with done + lastDoneDate.)
export function taskDone(st, taskId, sinceDay = null) {
  const live = (st.tasks || []).find((t) => t.id === taskId)
  if (live) {
    if (live.recur !== RECUR.NONE) return !!live.done && (!sinceDay || (live.lastDoneDate || '') >= sinceDay)
    return !!live.done
  }
  return (st.closedTasks || []).some((c) => c.srcId === taskId && c.done && !c.failed)
}

const taskPending = (st, taskId) => {
  const t = (st.tasks || []).find((x) => x.id === taskId)
  return !!t && !t.done
}

/**
 * What Voss checks in about right now, or null.
 * Priority: a due "slacking" promise (outside the cap and gap), then return
 * after a miss, an overdue task, and idleness.
 */
export function pickCheckin(st, now, today) {
  if (st.focus) return null
  const c = st.coach || {}
  if (c.silencedDay === today) return null

  const due = (c.promises || []).find(
    (p) => p.kind === 'slacking' && !p.checked && p.status !== 'kept' && p.dueAt != null && p.dueAt <= now && taskPending(st, p.taskId)
  )
  if (due) return { trigger: 'promise', taskId: due.taskId, promiseId: due.id }

  const count = c.day === today ? c.count || 0 : 0
  if (count >= COACH_MAX_PER_DAY) return null
  if (now - (c.lastAt || 0) < COACH_GAP_MS) return null
  const hour = new Date(now).getHours()
  if (hour < COACH_START_HOUR || hour >= COACH_END_HOUR) return null

  const pending = pendingToday(st, today)
  if (pending.length === 0) return null
  const top = sortByThreat(pending)[0]

  if (c.missDay === today && c.returnShown !== today) return { trigger: 'return', taskId: top.id }

  const overdue = pending.filter((t) => isOverdue(t, today))
  if (overdue.length) return { trigger: 'overdue', taskId: sortByThreat(overdue)[0].id }

  const morning = new Date(now)
  morning.setHours(COACH_START_HOUR, 0, 0, 0)
  const lastDone = (st.closedTasks || []).reduce((m, x) => (x.done && !x.failed && x.closedAt > m ? x.closedAt : m), 0)
  if (now - Math.max(lastDone, morning.getTime()) >= COACH_IDLE_MS) return { trigger: 'idle', taskId: top.id }
  return null
}

/**
 * Judge open promises. Returns the promises newly broken and newly kept
 * (as given; the caller marks them). "moreImportant" is only judged when a
 * night has ended, and only for promises made before tonight.
 */
export function judgePromises(st, now, today, { nightEnded = false } = {}) {
  const broken = []
  const kept = []
  ;((st.coach && st.coach.promises) || []).forEach((p) => {
    if (p.status !== 'open') return
    if (taskDone(st, p.taskId, p.madeDay)) { kept.push(p); return }
    if (p.kind === 'starting') {
      if (!st.focus && p.dueAt != null && now >= p.dueAt) broken.push(p)
    } else if (p.kind === 'slacking') {
      // a focus session on that very task is the promise being kept: wait
      if (p.dueAt != null && now >= p.dueAt && st.focus?.taskId !== p.taskId) broken.push(p)
    } else if (p.kind === 'moreImportant') {
      if (nightEnded && p.madeDay < today) broken.push(p)
    }
  })
  return { broken, kept }
}

// Fill {task}, {hours}, {promise} in one of Voss's lines.
export function fillLine(line, vars = {}) {
  return String(line)
    .replace(/\{task\}/g, vars.task || 'that task')
    .replace(/\{hours\}/g, vars.hours != null ? String(vars.hours) : 'hours')
    .replace(/\{promise\}/g, vars.promise || 'it')
}
