import { describe, it, expect } from 'vitest'
import { reckoningDue } from './CoachReckoning'

const at = (h, m = 0) => { const d = new Date(2026, 11, 3); d.setHours(h, m, 0, 0); return d }
const today = '2026-12-03'
const base = { lastInterrogation: null, silencedDay: null, lastFailXp: { date: today, bySector: { mind: 18 }, count: 1 }, today }

describe('reckoningDue', () => {
  it('opens from 23:30 when today cost failure XP', () => {
    expect(reckoningDue(at(23, 29), base)).toBe(false)
    expect(reckoningDue(at(23, 30), base)).toBe(true)
  })
  it('stays shut when silenced today', () => {
    expect(reckoningDue(at(23, 45), { ...base, silencedDay: today })).toBe(false)
  })
  it('stays shut with no failure XP today, once refunded, or once answered', () => {
    expect(reckoningDue(at(23, 45), { ...base, lastFailXp: null })).toBe(false)
    expect(reckoningDue(at(23, 45), { ...base, lastFailXp: { ...base.lastFailXp, date: '2026-12-02' } })).toBe(false)
    expect(reckoningDue(at(23, 45), { ...base, lastFailXp: { ...base.lastFailXp, refunded: true } })).toBe(false)
    expect(reckoningDue(at(23, 45), { ...base, lastInterrogation: today })).toBe(false)
  })
})
