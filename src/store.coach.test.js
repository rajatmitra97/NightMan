import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { useStore, initialData, todayKey, shiftKey } from './store'
import { normalizeState } from './lib/saveFile'
import { FOCUS_BREAK_XP_PENALTY, PROMISE_BROKEN_XP, THREAT } from './constants'

const S = () => useStore.getState()
const MIN = 60_000
let NOW

const task = (o = {}) => ({
  id: 'a', title: 'Budget review', sector: 'mind', threat: 'MEDIUM', recur: 'NONE', days: [], status: 'patrol',
  scheduledFor: null, createdAt: 1, committedAt: 1, createdDate: todayKey(), done: false, ...o,
})
const mind = () => S().sectors.mind
const setMind = (xp, lvl = 5) => useStore.setState((st) => ({ sectors: { ...st.sectors, mind: { xp, lvl } } }))
const overdueTask = (o = {}) => task({ createdDate: shiftKey(todayKey(), -1), penalized: true, ...o })

beforeEach(() => {
  vi.useFakeTimers()
  const d = new Date()
  d.setHours(15, 0, 0, 0)
  vi.setSystemTime(d)
  NOW = d.getTime()
  useStore.setState({ ...initialData(), toasts: [], coachCheckin: null })
  setMind(100)
})
afterEach(() => vi.useRealTimers())

describe('coachTick', () => {
  it('tick opens a check-in for an overdue task and counts it', () => {
    useStore.setState({ tasks: [overdueTask()] })
    S().coachTick(NOW)
    expect(S().coachCheckin).toMatchObject({ trigger: 'overdue', taskId: 'a', fury: null, at: NOW })
    expect(S().coach).toMatchObject({ day: todayKey(), count: 1, lastAt: NOW })
  })

  it('a check-in on a hidden tab raises a VOSS notification', () => {
    const sent = []
    vi.stubGlobal('Notification', Object.assign(function N(title, opts) { sent.push({ title, ...opts }) }, { permission: 'granted' }))
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    useStore.setState({ tasks: [overdueTask()] })
    S().coachTick(NOW)
    expect(sent).toHaveLength(1)
    expect(sent[0].title).toBe('VOSS')
    expect(sent[0].body).toContain('Budget review')
    delete document.hidden
    vi.unstubAllGlobals()
  })

  it('every toast the store raises is spoken by VOSS', () => {
    useStore.setState({ tasks: [task()] })
    S().completeTask('a')
    expect(S().toasts.length).toBeGreaterThan(0)
    S().toasts.forEach((t) => expect(['VOSS', 'UPGRADE ACQUIRED']).toContain(t.label))
  })

  it('tick does not open a second check-in while one is open', () => {
    useStore.setState({ tasks: [overdueTask()] })
    S().coachTick(NOW)
    const first = S().coachCheckin
    S().coachTick(NOW + 120 * MIN)
    expect(S().coachCheckin).toBe(first)
    expect(S().coach.count).toBe(1)
  })
})

describe('coachAnswer', () => {
  it('answer on a missing task returns ok:false and closes the check-in', () => {
    useStore.setState({ tasks: [overdueTask()] })
    S().coachTick(NOW)
    useStore.setState({ tasks: [] })
    expect(S().coachAnswer('starting')).toEqual({ ok: false })
    expect(S().coachCheckin).toBeNull()
  })

  it('starting starts focus and records a promise; breaking focus breaks it', () => {
    useStore.setState({ tasks: [overdueTask()] })
    S().coachTick(NOW)
    expect(S().coachAnswer('starting')).toEqual({ ok: true })
    expect(S().focus.taskId).toBe('a')
    expect(S().coachCheckin).toBeNull()
    expect(S().coach.promises[0]).toMatchObject({ kind: 'starting', taskId: 'a', status: 'open' })
    S().breakFocus()
    expect(S().coach.promises[0].status).toBe('broken')
    expect(mind().xp).toBe(100 - FOCUS_BREAK_XP_PENALTY - PROMISE_BROKEN_XP)
    // the next check-in carries his fury
    useStore.setState({ coach: { ...S().coach, lastAt: 0 } })
    S().coachTick(NOW + 100 * MIN)
    expect(S().coachCheckin.fury).toMatchObject({ kind: 'starting', title: 'Budget review' })
    expect(S().coach.fury).toBeNull()
  })

  it('a broken promise is charged once', () => {
    useStore.setState({ tasks: [task()] })
    useStore.setState({ coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    S().coachAnswer('slacking', { dueAt: NOW + 30 * MIN })
    S().coachTick(NOW + 31 * MIN)
    S().coachTick(NOW + 32 * MIN)
    useStore.setState({ coachCheckin: null })
    S().coachTick(NOW + 33 * MIN)
    expect(mind().xp).toBe(100 - PROMISE_BROKEN_XP)
  })

  it('slacking promise due while closed is broken on the first tick and checked in on', () => {
    useStore.setState({ tasks: [task()] })
    useStore.setState({ coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    S().coachAnswer('slacking', { dueAt: NOW - 5 * 3_600_000 })
    expect(S().coachCheckin).toBeNull()
    S().coachTick(NOW)
    expect(S().coach.promises[0].status).toBe('broken')
    expect(mind().xp).toBe(100 - PROMISE_BROKEN_XP)
    expect(S().coachCheckin).toMatchObject({ trigger: 'promise', taskId: 'a', fury: { kind: 'slacking' } })
    // answered once, it does not fire again
    S().coachAnswer('starting')
    S().completeFocus()
    S().coachTick(NOW + MIN)
    expect(S().coachCheckin).toBeNull()
  })

  it('slacking without a time is refused and keeps the check-in open', () => {
    useStore.setState({ tasks: [task()], coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    expect(S().coachAnswer('slacking', {})).toEqual({ ok: false })
    expect(S().coachCheckin).not.toBeNull()
  })

  it('done completes the task', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9)
    useStore.setState({ tasks: [task()], coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    expect(S().coachAnswer('done')).toEqual({ ok: true, proveIt: false })
    expect(S().tasks).toHaveLength(0)
    expect(S().coachCheckin).toBeNull()
    vi.restoreAllMocks()
  })

  it('done with proveIt keeps the check-in open until coachProve', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1)
    useStore.setState({ tasks: [task()], coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    expect(S().coachAnswer('done')).toEqual({ ok: true, proveIt: true })
    expect(S().coachCheckin).not.toBeNull()
    vi.restoreAllMocks()
    S().coachProve('Sent the numbers to the bank')
    expect(S().coachCheckin).toBeNull()
    expect(S().journal[0]).toMatchObject({ text: 'Sent the numbers to the bank', kind: 'coach' })
  })

  it('moreImportant with text files a journal entry', () => {
    useStore.setState({ tasks: [task()], coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    expect(S().coachAnswer('moreImportant', { text: 'Hospital run' })).toEqual({ ok: true })
    expect(S().journal[0]).toMatchObject({ text: 'Hospital run', kind: 'coach' })
    expect(S().coach.promises).toEqual([])
    expect(S().coachCheckin).toBeNull()
  })

  it('moreImportant with taskId records a promise judged at rollover', () => {
    useStore.setState({
      tasks: [task(), task({ id: 'b', title: 'Tax form', threat: 'LOW' })],
      coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW },
    })
    S().coachAnswer('moreImportant', { taskId: 'b' })
    expect(S().coach.promises[0]).toMatchObject({ kind: 'moreImportant', taskId: 'b', title: 'Tax form' })
    // the night ends with "b" undone: overdue penalties for a and b, plus the broken promise
    vi.setSystemTime(NOW + 24 * 3_600_000)
    S().rolloverCheck()
    expect(S().coach.promises[0].status).toBe('broken')
    const expected = 100 - THREAT.MEDIUM.penalty - THREAT.LOW.penalty - PROMISE_BROKEN_XP
    expect(mind().xp).toBe(expected)
  })
})

describe('review fixes', () => {
  it('deleting a task voids its promises (no 30 XP for a task that is gone)', () => {
    useStore.setState({ tasks: [task()], coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    S().coachAnswer('slacking', { dueAt: NOW + 30 * MIN })
    S().deleteTask('a')
    const afterDelete = mind().xp
    S().coachTick(NOW + 31 * MIN)
    expect(S().coach.promises[0].status).toBe('void')
    expect(mind().xp).toBe(afterDelete)
    expect(S().coach.fury).toBeNull()
  })

  it('an abandoned task counts toward the reckoning and its refund', () => {
    useStore.setState({ tasks: [task({ createdAt: 1, committedAt: 1 })] })
    S().deleteTask('a') // past the grace window → a paid abandon
    expect(S().lastFailXp).toMatchObject({ date: todayKey(), count: 1, bySector: { mind: THREAT.MEDIUM.penalty } })
    const after = mind().xp
    S().submitInterrogation('why', 1)
    expect(mind().xp).toBe(after + Math.round(THREAT.MEDIUM.penalty * 0.5))
  })

  it('the abandon toast judges the act, not the person', () => {
    useStore.setState({ tasks: [task()] })
    S().deleteTask('a')
    S().toasts.forEach((t) => expect(t.text.toLowerCase()).not.toMatch(/quitter|loser|worthless/))
  })
})

describe('silence and saves', () => {
  it('silence stops check-ins today but rollover still penalizes', () => {
    useStore.setState({ tasks: [overdueTask({ penalized: false, createdDate: todayKey() })] })
    useStore.setState({ coachCheckin: { trigger: 'idle', taskId: 'a', fury: null, at: NOW } })
    S().coachSilence()
    expect(S().coachCheckin).toBeNull()
    expect(S().coach.silencedDay).toBe(todayKey())
    useStore.setState({ coach: { ...S().coach, lastAt: 0 } })
    S().coachTick(NOW + 5 * 3_600_000)
    expect(S().coachCheckin).toBeNull()
    vi.setSystemTime(NOW + 24 * 3_600_000)
    S().rolloverCheck()
    expect(mind().xp).toBe(100 - THREAT.MEDIUM.penalty)
  })

  it('old save without coach loads with the default coach', () => {
    const old = { ...initialData() }
    delete old.coach
    const { data } = normalizeState(old, initialData())
    expect(data.coach).toEqual(initialData().coach)
  })

  it('a damaged coach is repaired', () => {
    const { data } = normalizeState({ ...initialData(), coach: { count: 2, promises: 'x' } }, initialData())
    expect(data.coach).toMatchObject({ count: 2, promises: [], silencedDay: null })
  })
})
