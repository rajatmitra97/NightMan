import { describe, it, expect } from 'vitest'
import { reckoningDue } from './CoachReckoning'

const at = (h, m = 0) => { const d = new Date(2026, 11, 3); d.setHours(h, m, 0, 0); return d }
const base = { lastInterrogation: null, silencedDay: null, failsToday: 2, today: '2026-12-03' }

describe('reckoningDue', () => {
  it('opens from 23:30 when tasks failed today', () => {
    expect(reckoningDue(at(23, 29), base)).toBe(false)
    expect(reckoningDue(at(23, 30), base)).toBe(true)
  })
  it('stays shut when silenced today', () => {
    expect(reckoningDue(at(23, 45), { ...base, silencedDay: '2026-12-03' })).toBe(false)
  })
  it('stays shut with no failures or once answered', () => {
    expect(reckoningDue(at(23, 45), { ...base, failsToday: 0 })).toBe(false)
    expect(reckoningDue(at(23, 45), { ...base, lastInterrogation: '2026-12-03' })).toBe(false)
  })
})
