import { describe, it, expect } from 'vitest'
import { pickCheckin, judgePromises, fillLine } from './coach'
import { initialData, localDateKey, shiftKey } from '../store'
import { COACH_GAP_MS, COACH_IDLE_MS } from '../constants'

const at = (h, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime() }
const NOW = at(15)
const TODAY = localDateKey(new Date(NOW))
const YDAY = shiftKey(TODAY, -1)
const MIN = 60_000

const task = (o = {}) => ({
  id: 't' + Math.random().toString(36).slice(2, 6), title: 'Task', sector: 'mind', threat: 'MEDIUM',
  recur: 'NONE', days: [], status: 'patrol', scheduledFor: null, createdAt: 1, createdDate: TODAY, done: false, ...o,
})
const coach = (o = {}) => ({ day: TODAY, count: 0, lastAt: 0, silencedDay: null, missDay: null, returnShown: null, promises: [], fury: null, ...o })
const state = (tasks = [], c = {}, extra = {}) => ({ ...initialData(), tasks, coach: coach(c), ...extra })
const promise = (o = {}) => ({ id: 'p1', kind: 'slacking', taskId: 'a', title: 'Task', madeDay: TODAY, madeAt: NOW - 60 * MIN, dueAt: NOW - MIN, status: 'open', ...o })

describe('pickCheckin', () => {
  it('returns null with no pending tasks', () => {
    expect(pickCheckin(state(), NOW, TODAY)).toBeNull()
  })

  it('overdue picks the most urgent overdue one-off', () => {
    const lo = task({ id: 'lo', threat: 'LOW', createdDate: YDAY })
    const hi = task({ id: 'hi', threat: 'HIGH', createdDate: YDAY })
    expect(pickCheckin(state([lo, hi]), NOW, TODAY)).toEqual({ trigger: 'overdue', taskId: 'hi' })
  })

  it('overdue ignores routines', () => {
    const r = task({ recur: 'DAILY', createdDate: shiftKey(TODAY, -3), done: true })
    expect(pickCheckin(state([r]), NOW, TODAY)).toBeNull()
  })

  it('overdue ignores backlog tasks', () => {
    const b = task({ status: 'backlog', createdDate: YDAY })
    expect(pickCheckin(state([b]), NOW, TODAY)).toBeNull()
  })

  it('respects the daily cap of 3', () => {
    const od = task({ createdDate: YDAY })
    expect(pickCheckin(state([od], { count: 3 }), NOW, TODAY)).toBeNull()
  })

  it('a cap from yesterday does not block today', () => {
    const od = task({ createdDate: YDAY })
    expect(pickCheckin(state([od], { day: YDAY, count: 3 }), NOW, TODAY)).not.toBeNull()
  })

  it('respects the 90-minute gap', () => {
    const od = task({ createdDate: YDAY })
    expect(pickCheckin(state([od], { lastAt: NOW - 89 * MIN }), NOW, TODAY)).toBeNull()
    expect(pickCheckin(state([od], { lastAt: NOW - 91 * MIN }), NOW, TODAY)).not.toBeNull()
    expect(COACH_GAP_MS).toBe(90 * MIN)
  })

  it('stays quiet before 08:00 and from 23:00', () => {
    const od = task({ createdDate: YDAY })
    expect(pickCheckin(state([od]), at(7, 59), TODAY)).toBeNull()
    expect(pickCheckin(state([od]), at(23), TODAY)).toBeNull()
    expect(pickCheckin(state([od]), at(8), TODAY)).not.toBeNull()
  })

  it('stays quiet while silenced today', () => {
    const od = task({ createdDate: YDAY })
    expect(pickCheckin(state([od], { silencedDay: TODAY }), NOW, TODAY)).toBeNull()
    expect(pickCheckin(state([od], { silencedDay: YDAY }), NOW, TODAY)).not.toBeNull()
  })

  it('stays quiet during a focus session', () => {
    const a = task({ id: 'a', createdDate: YDAY })
    const st = state([a], { missDay: TODAY, promises: [promise()] }, { focus: { taskId: 'a', endsAt: NOW + MIN } })
    expect(pickCheckin(st, NOW, TODAY)).toBeNull()
  })

  it('return beats overdue', () => {
    const od = task({ createdDate: YDAY })
    expect(pickCheckin(state([od], { missDay: TODAY }), NOW, TODAY).trigger).toBe('return')
    expect(pickCheckin(state([od], { missDay: TODAY, returnShown: TODAY }), NOW, TODAY).trigger).toBe('overdue')
  })

  it('idle fires after 4 hours without a completion', () => {
    const a = task({ id: 'a' })
    const doneAt = (ms) => ({ closedTasks: [{ ...task({ id: 'x' }), srcId: 'z', done: true, closedAt: ms, closedDate: TODAY }] })
    expect(pickCheckin(state([a], {}, doneAt(NOW - 3 * 3_600_000)), NOW, TODAY)).toBeNull()
    expect(pickCheckin(state([a], {}, doneAt(NOW - COACH_IDLE_MS)), NOW, TODAY)).toEqual({ trigger: 'idle', taskId: 'a' })
    // the clock starts at 08:00 at the earliest: 11:00 with no completion is only 3 hours
    expect(pickCheckin(state([a]), at(11), TODAY)).toBeNull()
    expect(pickCheckin(state([a]), at(12), TODAY)).not.toBeNull()
  })

  it('a due slacking promise fires even at the cap', () => {
    const a = task({ id: 'a' })
    const st = state([a], { count: 3, lastAt: NOW - MIN, promises: [promise()] })
    expect(pickCheckin(st, NOW, TODAY)).toEqual({ trigger: 'promise', taskId: 'a', promiseId: 'p1' })
  })

  it('a promise already checked or whose task is done does not fire', () => {
    const a = task({ id: 'a' })
    expect(pickCheckin(state([a], { count: 3, promises: [promise({ checked: true })] }), NOW, TODAY)).toBeNull()
    expect(pickCheckin(state([], { count: 3, promises: [promise()] }), NOW, TODAY)).toBeNull()
  })

  it('a deferred routine is not picked today', () => {
    const r = task({ id: 'r', recur: 'DAILY', skippedOn: TODAY })
    expect(pickCheckin(state([r]), NOW, TODAY)).toBeNull()
  })
})

describe('judgePromises', () => {
  const doneCopy = (srcId) => ({ ...task({ id: 'c' + srcId }), srcId, done: true, closedAt: NOW, closedDate: TODAY })

  it('starting is kept when the task is done', () => {
    const st = state([], { promises: [promise({ kind: 'starting' })] }, { closedTasks: [doneCopy('a')] })
    const r = judgePromises(st, NOW, TODAY)
    expect(r.kept.map((p) => p.id)).toEqual(['p1'])
    expect(r.broken).toEqual([])
  })

  it('starting is broken when focus is gone past its due time', () => {
    const st = state([task({ id: 'a' })], { promises: [promise({ kind: 'starting' })] })
    expect(judgePromises(st, NOW, TODAY).broken.map((p) => p.id)).toEqual(['p1'])
    const focusing = { ...st, focus: { taskId: 'a', endsAt: NOW + MIN } }
    expect(judgePromises(focusing, NOW, TODAY).broken).toEqual([])
  })

  it('slacking due while the app was closed is broken', () => {
    const st = state([task({ id: 'a' })], { promises: [promise({ dueAt: NOW - 5 * 3_600_000 })] })
    expect(judgePromises(st, NOW, TODAY).broken).toHaveLength(1)
    const notYet = state([task({ id: 'a' })], { promises: [promise({ dueAt: NOW + MIN })] })
    expect(judgePromises(notYet, NOW, TODAY).broken).toEqual([])
  })

  it('slacking waits while you are focusing on that task', () => {
    const st = state([task({ id: 'a' })], { promises: [promise()] }, { focus: { taskId: 'a', endsAt: NOW + MIN } })
    expect(judgePromises(st, NOW, TODAY).broken).toEqual([])
  })

  it('moreImportant waits for the night to end', () => {
    const p = promise({ kind: 'moreImportant', dueAt: null, madeDay: YDAY })
    const st = state([task({ id: 'a' })], { promises: [p] })
    expect(judgePromises(st, NOW, TODAY).broken).toEqual([])
    expect(judgePromises(st, NOW, TODAY, { nightEnded: true }).broken).toHaveLength(1)
    const doneSt = state([], { promises: [p] }, { closedTasks: [doneCopy('a')] })
    expect(judgePromises(doneSt, NOW, TODAY, { nightEnded: true }).kept).toHaveLength(1)
  })

  it('a done routine keeps its promise', () => {
    const st = state([task({ id: 'a', recur: 'DAILY', done: true, lastDoneDate: TODAY })], { promises: [promise()] })
    expect(judgePromises(st, NOW, TODAY).kept).toHaveLength(1)
  })

  it('ignores promises already judged', () => {
    const st = state([task({ id: 'a' })], { promises: [promise({ status: 'broken' })] })
    expect(judgePromises(st, NOW, TODAY)).toEqual({ broken: [], kept: [] })
  })
})

describe('fillLine', () => {
  it('fillLine replaces placeholders', () => {
    expect(fillLine('{task}. {hours}h. {promise}. {task}', { task: 'Run', hours: 2, promise: 'Read' })).toBe('Run. 2h. Read. Run')
    expect(fillLine('{task}', {})).toBe('that task')
  })
})
