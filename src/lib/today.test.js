import { describe, it, expect } from 'vitest'
import { selectNextMove, selectToday, selectLater } from './today'
import { initialData, localDateKey, shiftKey } from '../store'

const TODAY = localDateKey(new Date())
const task = (o = {}) => ({
  id: 't' + Math.random().toString(36).slice(2, 6), title: 'Task', sector: 'mind', threat: 'MEDIUM',
  recur: 'NONE', days: [], status: 'patrol', scheduledFor: null, createdAt: 1, createdDate: TODAY, done: false, ...o,
})
const st = (tasks, extra = {}) => ({ ...initialData(), tasks, ...extra })

describe('today selectors', () => {
  it('next move prefers an overdue task over a higher-threat today task', () => {
    const crit = task({ id: 'crit', threat: 'CRITICAL' })
    const late = task({ id: 'late', threat: 'LOW', createdDate: shiftKey(TODAY, -1) })
    expect(selectNextMove(st([crit, late]), TODAY).id).toBe('late')
  })

  it('next move is the most urgent pending task when nothing is overdue', () => {
    const lo = task({ id: 'lo', threat: 'LOW' })
    const hi = task({ id: 'hi', threat: 'HIGH' })
    expect(selectNextMove(st([lo, hi]), TODAY).id).toBe('hi')
    expect(selectNextMove(st([]), TODAY)).toBeNull()
  })

  it('today excludes backlog and future-scheduled tasks', () => {
    const now = task({ id: 'now' })
    const back = task({ id: 'back', status: 'backlog' })
    const fut = task({ id: 'fut', scheduledFor: shiftKey(TODAY, 2) })
    expect(selectToday(st([now, back, fut]), TODAY).pending.map((t) => t.id)).toEqual(['now'])
  })

  it('later lists them soonest first', () => {
    const back = task({ id: 'back', status: 'backlog' })
    const far = task({ id: 'far', scheduledFor: shiftKey(TODAY, 5) })
    const near = task({ id: 'near', scheduledFor: shiftKey(TODAY, 1) })
    expect(selectLater(st([back, far, near]), TODAY).map((t) => t.id)).toEqual(['near', 'far', 'back'])
  })

  it('done includes tasks completed today', () => {
    const closed = [
      { ...task({ id: 'c1' }), srcId: 'a', done: true, closedDate: TODAY, closedAt: 2 },
      { ...task({ id: 'c2' }), srcId: 'b', done: true, closedDate: shiftKey(TODAY, -1), closedAt: 1 },
      { ...task({ id: 'c3' }), srcId: 'c', failed: true, closedDate: TODAY, closedAt: 3 },
    ]
    const routine = task({ id: 'r', recur: 'DAILY', done: true, lastDoneDate: TODAY })
    const done = selectToday(st([routine], { closedTasks: closed }), TODAY).done.map((t) => t.id)
    expect(done.sort()).toEqual(['c1', 'r'])
  })

  it('a routine deferred tonight leaves the next move and the pending list', () => {
    const r = task({ id: 'r', recur: 'DAILY', skippedOn: TODAY })
    expect(selectNextMove(st([r]), TODAY)).toBeNull()
    expect(selectToday(st([r]), TODAY).pending).toEqual([])
  })
})
