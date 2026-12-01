import { describe, it, expect, beforeEach } from 'vitest'
import { useStore, initialData, todayKey, shiftKey, activeGoals } from './store'

const S = () => useStore.getState()
const draft = (o = {}) => ({
  title: 'Ship it', kind: 'finish', sector: 'mind', outcome: 'done', obstacle: { text: '', cause: null },
  plans: [{ if: 'a', then: 'b' }], deadline: null, perWeek: null, ...o,
})
const ageGoal = (id, nights) => useStore.setState((st) => ({
  goals: st.goals.map((g) => (g.id === id ? { ...g, createdDate: shiftKey(todayKey(), -nights) } : g)),
}))
const setMs = (id, ms) => useStore.setState((st) => ({ goals: st.goals.map((g) => (g.id === id ? { ...g, milestones: ms } : g)) }))
const ms = (id, o = {}) => ({ id, title: id, done: true, doneDate: todayKey(), paid: false, viaTask: true, ...o })

beforeEach(() => useStore.setState(initialData()))

describe('addGoal / activate', () => {
  it('fills defaults and is active with a plan', () => {
    const r = S().addGoal(draft())
    expect(r).toMatchObject({ ok: true, status: 'active' })
    const g = S().goals[0]
    expect(g.plans[0].id).toBeTruthy()
    expect(g).toMatchObject({ needsPlan: false, paid: false, weeksPaid: [], milestones: [], createdDate: todayKey() })
  })
  it('with 3 active goals the 4th is paused and activate returns cap', () => {
    for (let i = 0; i < 3; i++) S().addGoal(draft())
    const r = S().addGoal(draft())
    expect(r.status).toBe('paused')
    expect(S().activateGoal(r.id)).toEqual({ ok: false, reason: 'cap' })
    expect(activeGoals(S())).toHaveLength(3)
  })
  it('without plans is paused; activate needs_plan', () => {
    const r = S().addGoal(draft({ plans: [] }))
    expect(r.status).toBe('paused')
    expect(S().activateGoal(r.id)).toEqual({ ok: false, reason: 'needs_plan' })
    S().addPlan(r.id, 'x', 'y')
    expect(S().activateGoal(r.id).ok).toBe(true)
  })
  it('needsPlan blocks activation until cleared', () => {
    const r = S().addGoal(draft({ needsPlan: true }))
    expect(S().activateGoal(r.id)).toEqual({ ok: false, reason: 'needs_plan' })
    S().updateGoal(r.id, { needsPlan: false })
    expect(S().activateGoal(r.id).ok).toBe(true)
  })
  it('unknown ids are not_found', () => {
    for (const r of [S().updateGoal('x', {}), S().activateGoal('x'), S().pauseGoal('x'), S().dropGoal('x', 'r'), S().retireGoal('x'), S().completeGoal('x'), S().addPlan('x', 'a', 'b'), S().removePlan('x', 'p'), S().addMilestone('x', 't'), S().toggleMilestone('x', 'm')])
      expect(r).toEqual({ ok: false, reason: 'not_found' })
    expect(S().milestoneToTask('x', 'm')).toBe(null)
  })
})

describe('drop / pause', () => {
  it('dropGoal clears goalId on open tasks, keeps closed, one journal entry', () => {
    const { id } = S().addGoal(draft({ title: 'Big' }))
    const tid = S().addTask({ title: 't', sector: 'mind', threat: 'LOW', goalId: id })
    useStore.setState({ closedTasks: [{ id: 'c', title: 'c', goalId: id, done: true }] })
    const r = S().dropGoal(id, 'changed mind')
    expect(r.ok).toBe(true)
    expect(S().goals[0].status).toBe('dropped')
    expect(S().tasks.find((t) => t.id === tid).goalId).toBe(null)
    expect(S().closedTasks[0].goalId).toBe(id)
    expect(S().journal).toHaveLength(1)
    expect(S().journal[0].text).toBe('Dropped goal "Big": changed mind')
    expect(S().journal[0].kind).toBe('thought')
  })
  it('pauseGoal keeps goalId on tasks', () => {
    const { id } = S().addGoal(draft())
    const tid = S().addTask({ title: 't', sector: 'mind', threat: 'LOW', goalId: id })
    expect(S().pauseGoal(id).ok).toBe(true)
    expect(S().goals[0].status).toBe('paused')
    expect(S().tasks.find((t) => t.id === tid).goalId).toBe(id)
  })
})

describe('completeGoal', () => {
  it('pays when old enough with 2 task milestones, once', () => {
    const { id } = S().addGoal(draft())
    ageGoal(id, 7)
    setMs(id, [ms('a'), ms('b')])
    const before = S().sectors.mind.xp
    const r = S().completeGoal(id)
    expect(r).toMatchObject({ ok: true, paidXp: 150, paidCoins: 20 })
    expect(S().coins).toBe(20)
    expect(S().sectors.mind.xp).toBeGreaterThan(before)
    expect(S().goals[0]).toMatchObject({ status: 'done', paid: true })
    expect(S().completeGoal(id).ok).toBe(false)
  })
  it('young goal completes unpaid', () => {
    const { id } = S().addGoal(draft())
    ageGoal(id, 3)
    setMs(id, [ms('a'), ms('b')])
    const r = S().completeGoal(id)
    expect(r).toMatchObject({ ok: true, paidXp: 0, paidCoins: 0 })
    expect(S().goals[0].status).toBe('done')
  })
  it('too few task milestones completes unpaid', () => {
    const { id } = S().addGoal(draft())
    ageGoal(id, 10)
    setMs(id, [ms('a'), ms('b', { viaTask: false })])
    expect(S().completeGoal(id)).toMatchObject({ ok: true, paidXp: 0 })
  })
  it('fails while a milestone is open', () => {
    const { id } = S().addGoal(draft())
    setMs(id, [ms('a'), ms('b', { done: false })])
    expect(S().completeGoal(id).ok).toBe(false)
    expect(S().goals[0].status).toBe('active')
  })
  it('fails for ongoing goals', () => {
    const { id } = S().addGoal(draft({ kind: 'ongoing', perWeek: 3 }))
    expect(S().completeGoal(id).ok).toBe(false)
  })
})

describe('lifecycle guards', () => {
  it('paused finish goal cannot complete', () => {
    const { id } = S().addGoal(draft())
    S().pauseGoal(id)
    expect(S().completeGoal(id)).toEqual({ ok: false, reason: 'paused' })
  })
  it('retiring a done or dropped ongoing goal is closed, no journal', () => {
    const a = S().addGoal(draft({ kind: 'ongoing', perWeek: 3 }))
    S().dropGoal(a.id, 'x')
    const n = S().journal.length
    expect(S().retireGoal(a.id)).toEqual({ ok: false, reason: 'closed' })
    expect(S().journal).toHaveLength(n)
  })
  it('dropGoal with blank reason has no trailing colon', () => {
    const { id } = S().addGoal(draft({ title: 'Big' }))
    S().dropGoal(id, '   ')
    expect(S().journal[0].text).toBe('Dropped goal "Big".')
  })
})

describe('retire / milestones', () => {
  it('retireGoal fails on finish goal, works on ongoing with no XP', () => {
    const a = S().addGoal(draft())
    expect(S().retireGoal(a.id).ok).toBe(false)
    const b = S().addGoal(draft({ kind: 'ongoing', perWeek: 3 }))
    const xp = JSON.stringify(S().sectors)
    expect(S().retireGoal(b.id).ok).toBe(true)
    expect(S().goals.find((g) => g.id === b.id).status).toBe('done')
    expect(JSON.stringify(S().sectors)).toBe(xp)
    expect(S().journal).toHaveLength(1)
  })
  it('toggleMilestone flips done/doneDate and never changes XP', () => {
    const { id } = S().addGoal(draft())
    S().addMilestone(id, 'step')
    const m = S().goals[0].milestones[0]
    expect(m).toMatchObject({ title: 'step', done: false, doneDate: null, paid: false, viaTask: false })
    const xp = JSON.stringify(S().sectors)
    S().toggleMilestone(id, m.id)
    expect(S().goals[0].milestones[0]).toMatchObject({ done: true, doneDate: todayKey() })
    S().toggleMilestone(id, m.id)
    expect(S().goals[0].milestones[0]).toMatchObject({ done: false, doneDate: null })
    expect(JSON.stringify(S().sectors)).toBe(xp)
  })
  it('milestoneToTask creates a MEDIUM task linked to goal and milestone', () => {
    const { id } = S().addGoal(draft({ sector: 'body' }))
    S().addMilestone(id, 'step')
    const m = S().goals[0].milestones[0]
    const tid = S().milestoneToTask(id, m.id)
    expect(S().tasks.find((t) => t.id === tid)).toMatchObject({ threat: 'MEDIUM', sector: 'body', goalId: id, milestoneId: m.id, title: 'step' })
  })
  it('removePlan removes by id', () => {
    const { id } = S().addGoal(draft())
    S().removePlan(id, S().goals[0].plans[0].id)
    expect(S().goals[0].plans).toHaveLength(0)
  })
})
