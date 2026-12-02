import { describe, it, expect } from 'vitest'
import { parseIntel } from './store'

const goals = [
  { id: 'g', title: 'Run a 10k', status: 'active' },
  { id: 'p', title: 'Paused thing', status: 'paused' },
]

describe('parseIntel @goal', () => {
  it('links the goal and strips the token', () => {
    const r = parseIntel('run 5k @run !high', goals)
    expect(r.goalId).toBe('g')
    expect(r.title).toBe('run 5k')
    expect(r.title).not.toContain('@run')
  })
  it('leaves unknown @tokens in the title', () => {
    const r = parseIntel('call @xyz today', goals)
    expect(r.goalId).toBeNull()
    expect(r.title).toContain('@xyz')
  })
  it('leaves an e-mail address intact', () => {
    const r = parseIntel('mail bob@run.com', goals)
    expect(r.goalId).toBeNull()
    expect(r.title).toBe('mail bob@run.com')
  })
  it('links @run at the start of the text', () => {
    const r = parseIntel('@run 5k', goals)
    expect(r.goalId).toBe('g')
    expect(r.title).toBe('5k')
  })
  it('never matches a paused goal', () => {
    const r = parseIntel('do it @paused', goals)
    expect(r.goalId).toBeNull()
    expect(r.title).toContain('@paused')
  })
  it('defaults to null with no goals, and a bare @ stays', () => {
    expect(parseIntel('hello').goalId).toBeNull()
    const r = parseIntel('email @ noon', goals)
    expect(r.goalId).toBeNull()
    expect(r.title).toBe('email @ noon')
  })
})

describe('threat tokens', () => {
  it('!critical and !crit set the top threat', () => {
    expect(parseIntel('fix the roof !critical').threat).toBe('CRITICAL')
    expect(parseIntel('fix the roof !crit').threat).toBe('CRITICAL')
  })
})
