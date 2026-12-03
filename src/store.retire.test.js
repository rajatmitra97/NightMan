import { describe, it, expect, beforeEach } from 'vitest'
import { useStore, initialData, todayKey, shiftKey, keyToDate } from './store'
import { THREAT } from './constants'

const S = () => useStore.getState()
const today = () => todayKey()
const yesterday = () => shiftKey(todayKey(), -1)
const mindXp = () => S().sectors.mind

// a one-off task created `nights` ago, still open
const overdue = (o = {}) => ({
  id: 'od', title: 'Budget review', sector: 'mind', threat: 'HIGH', recur: 'NONE', days: [],
  status: 'patrol', scheduledFor: null, createdAt: 1, committedAt: 1,
  createdDate: shiftKey(todayKey(), -2), done: false, ...o,
})

beforeEach(() => {
  useStore.setState({ ...initialData(), toasts: [], lastSeen: yesterday() })
  useStore.setState((st) => ({ sectors: { ...st.sectors, mind: { xp: 30, lvl: 5 } } }))
})

describe('rollover after retiring locks', () => {
  it('rollover penalizes an overdue one-off once and keeps it open', () => {
    useStore.setState({ tasks: [overdue()] })
    S().rolloverCheck()
    const t = S().tasks.find((x) => x.id === 'od')
    expect(t).toBeTruthy()
    expect(t.penalized).toBe(true)
    expect(t.locked).toBeFalsy()
    expect(mindXp()).toEqual({ xp: 30 - THREAT.HIGH.penalty, lvl: 5 })
    useStore.setState({ lastSeen: yesterday() })
    S().rolloverCheck()
    expect(mindXp()).toEqual({ xp: 30 - THREAT.HIGH.penalty, lvl: 5 })
    expect(S().tasks.find((x) => x.id === 'od')).toBeTruthy()
  })

  it('rollover charges no entropy toll for booked slots', () => {
    const wd = keyToDate(yesterday()).getDay()
    useStore.setState({ tasks: [overdue()], schedule: { [`${wd}:1200`]: 'od' } })
    S().rolloverCheck()
    expect(mindXp()).toEqual({ xp: 30 - THREAT.HIGH.penalty, lvl: 5 })
    expect(S().toasts.some((t) => t.label === 'ENTROPY')).toBe(false)
  })

  it('rollover never offers a wager', () => {
    useStore.setState({ tasks: [overdue()], streak: 10 })
    S().rolloverCheck()
    expect(S().wager).toBeNull()
  })

  it('rollover clears a lit signal without a penalty', () => {
    useStore.setState({ tasks: [overdue({ createdDate: today() })], signal: { taskId: 'od', date: yesterday() } })
    S().rolloverCheck()
    expect(mindXp()).toEqual({ xp: 30, lvl: 5 })
  })

  it('reckoning refunds half of today\'s failure XP as XP', () => {
    useStore.setState({ tasks: [overdue()], coins: 7 })
    S().rolloverCheck()
    const after = mindXp().xp
    S().submitInterrogation('why', 1)
    expect(mindXp().xp).toBe(after + Math.round(THREAT.HIGH.penalty * 0.5))
    expect(S().coins).toBe(7)
  })

  it('reckoning refunds nothing for an earlier night', () => {
    useStore.setState({ tasks: [overdue()] })
    S().rolloverCheck()
    useStore.setState((st) => ({ lastFailXp: { ...st.lastFailXp, date: shiftKey(today(), -3) } }))
    const after = mindXp().xp
    S().submitInterrogation('why', 1)
    expect(mindXp().xp).toBe(after)
  })
})

describe('absorbWiretap', () => {
  it('absorbWiretap turns intel into today tasks', () => {
    useStore.setState({ wiretap: [{ id: 'w', text: 'Call bank', at: 1 }] })
    expect(S().absorbWiretap()).toBe(1)
    expect(S().tasks.some((t) => t.title === 'Call bank')).toBe(true)
    expect(S().wiretap).toEqual([])
    expect(S().absorbWiretap()).toBe(0)
  })
})
