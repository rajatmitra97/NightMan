import { describe, it, expect } from 'vitest'
import { retireFeatures } from './retire'

const base = () => ({
  tasks: [{ id: 'a', locked: true, lockedAt: 1, title: 'x' }, { id: 'b', title: 'y' }],
  signal: { taskId: 'a', date: '2026-01-01' },
  wager: { state: 'offered' },
  schedule: { '1:600': 'a' },
  gadgets: ['grapple'],
  boss: { id: 'b1', hp: 3 },
  coins: 42,
})

describe('retireFeatures', () => {
  it('unlocks locked tasks and marks them penalized', () => {
    const out = retireFeatures(base())
    expect(out.tasks[0]).toMatchObject({ id: 'a', locked: false, penalized: true })
    expect(out.tasks[1]).toEqual({ id: 'b', title: 'y' })
  })
  it('clears a lit signal and a pending wager', () => {
    const out = retireFeatures(base())
    expect(out.signal).toBeNull()
    expect(out.wager).toBeNull()
  })
  it('is idempotent', () => {
    const once = retireFeatures(base())
    expect(retireFeatures(once)).toEqual(once)
  })
  it('keeps retired fields', () => {
    const s = base()
    const out = retireFeatures(s)
    expect(out.schedule).toEqual(s.schedule)
    expect(out.gadgets).toEqual(s.gadgets)
    expect(out.boss).toEqual(s.boss)
    expect(out.coins).toBe(42)
  })
  it('fixes the retired Day Self theme to mask', () => {
    expect(retireFeatures({ ...base(), mode: 'day' }).mode).toBe('mask')
    expect(retireFeatures({ ...base(), mode: 'mask' }).mode).toBe('mask')
  })

  it('does not mutate its input', () => {
    const s = base()
    retireFeatures(s)
    expect(s.tasks[0].locked).toBe(true)
    expect(s.wager).toEqual({ state: 'offered' })
  })
})
