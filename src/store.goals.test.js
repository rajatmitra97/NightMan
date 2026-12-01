import { describe, it, expect, beforeEach } from 'vitest'
import { useStore, initialData, todayKey, shiftKey, activeGoals } from './store'
import { THREAT, MILESTONE_BONUS_XP, WEEK_MET_BONUS_XP } from './constants'
import { weekKeyOf } from './lib/goals'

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

describe('goal rewards in completeTask', () => {
  const mk = (o = {}) => ({
    id: 't' + Math.random().toString(36).slice(2), title: 'x', sector: 'mind', threat: 'LOW', recur: 'NONE', days: [],
    status: 'patrol', done: false, createdDate: todayKey(), ...o,
  })
  const put = (...tasks) => useStore.setState({ tasks })
  const activeId = (o = {}) => S().addGoal(draft(o)).id
  const pauseAll = () => useStore.setState((st) => ({ goals: st.goals.map((x) => ({ ...x, status: 'paused' })) }))

  it('MEDIUM linked to an active goal gets x1.25; LOW one-off base; LOW routine x1.25; paused base', () => {
    const g = activeId()
    const a = mk({ threat: 'MEDIUM', goalId: g }); const b = mk({ goalId: g }); const c = mk({ goalId: g, recur: 'DAILY' })
    put(a, b, c)
    expect(S().completeTask(a.id).gainedXp).toBe(Math.round(THREAT.MEDIUM.xp * 1.25))
    expect(S().completeTask(b.id).gainedXp).toBe(THREAT.LOW.xp)
    expect(S().completeTask(c.id).gainedXp).toBe(Math.round(THREAT.LOW.xp * 1.25))
    pauseAll()
    const d = mk({ threat: 'MEDIUM', goalId: g }); put(d)
    expect(S().completeTask(d.id).gainedXp).toBe(THREAT.MEDIUM.xp)
  })

  it('milestone via task: ticks, pays +40 once, then +0', () => {
    const g = activeId()
    setMs(g, [{ id: 'm1', title: 'm', done: false, doneDate: null, paid: false, viaTask: false }])
    const a = mk({ goalId: g, milestoneId: 'm1' }); put(a)
    expect(S().completeTask(a.id).goalBonusXp).toBe(MILESTONE_BONUS_XP)
    expect(S().goals[0].milestones[0]).toMatchObject({ done: true, viaTask: true, paid: true, doneDate: todayKey() })
    setMs(g, [{ ...S().goals[0].milestones[0], done: false }])
    const b = mk({ goalId: g, milestoneId: 'm1' }); put(b)
    expect(S().completeTask(b.id).goalBonusXp).toBe(0)
    expect(S().goals[0].milestones[0].done).toBe(true)
  })

  it('two milestone tasks the same night: only the first pays', () => {
    const g = activeId()
    setMs(g, [
      { id: 'm1', title: 'a', done: false, doneDate: null, paid: false, viaTask: false },
      { id: 'm2', title: 'b', done: false, doneDate: null, paid: false, viaTask: false },
    ])
    const a = mk({ goalId: g, milestoneId: 'm1' }); const b = mk({ goalId: g, milestoneId: 'm2' }); put(a, b)
    expect(S().completeTask(a.id).goalBonusXp).toBe(MILESTONE_BONUS_XP)
    expect(S().completeTask(b.id).goalBonusXp).toBe(0)
    expect(S().goals[0].milestones[1]).toMatchObject({ done: true, viaTask: true, paid: false })
  })

  it('paused goal: milestone ticked but unpaid', () => {
    const g = activeId()
    setMs(g, [{ id: 'm1', title: 'm', done: false, doneDate: null, paid: false, viaTask: false }])
    pauseAll()
    const a = mk({ goalId: g, milestoneId: 'm1' }); put(a)
    expect(S().completeTask(a.id).goalBonusXp).toBe(0)
    expect(S().goals[0].milestones[0]).toMatchObject({ done: true, paid: false })
  })

  it('weekly bonus pays on the perWeek-th completion once', () => {
    const g = activeId({ kind: 'ongoing', perWeek: 2 })
    const [a, b, c] = [mk({ goalId: g }), mk({ goalId: g }), mk({ goalId: g })]
    put(a, b, c)
    expect(S().completeTask(a.id).goalBonusXp).toBe(0)
    expect(S().completeTask(b.id).goalBonusXp).toBe(WEEK_MET_BONUS_XP)
    expect(S().goals[0].weeksPaid).toEqual([weekKeyOf(todayKey())])
    expect(S().completeTask(c.id).goalBonusXp).toBe(0)
    expect(S().goals[0].weeksPaid).toHaveLength(1)
  })

  it('paused ongoing goal pays no weekly bonus', () => {
    const g = activeId({ kind: 'ongoing', perWeek: 1 })
    pauseAll()
    const a = mk({ goalId: g }); put(a)
    expect(S().completeTask(a.id).goalBonusXp).toBe(0)
    expect(S().goals[0].weeksPaid).toEqual([])
  })

  it('bonus lands in the sector and tonight completionLog points', () => {
    const g = activeId({ kind: 'ongoing', perWeek: 1 })
    const a = mk({ goalId: g }); put(a)
    const r = S().completeTask(a.id)
    expect(r.goalBonusXp).toBe(WEEK_MET_BONUS_XP)
    expect(S().completionLog.at(-1).points).toBe(r.gainedXp + WEEK_MET_BONUS_XP)
  })
})

describe('wizard UI state', () => {
  it('opens and closes, and is not persisted', async () => {
    const { PERSISTED_KEYS } = await import('./store')
    expect(PERSISTED_KEYS).not.toContain('wizard')
    S().openWizard()
    expect(S().wizard).toMatchObject({ goalId: null })
    const n1 = S().wizard.nonce
    S().openWizard('g1')
    expect(S().wizard).toMatchObject({ goalId: 'g1' })
    expect(S().wizard.nonce).not.toBe(n1)
    S().closeWizard()
    expect(S().wizard).toBeNull()
  })
  it('stores a requested start step', () => {
    S().openWizard('g1', { step: 4 })
    expect(S().wizard).toMatchObject({ goalId: 'g1', step: 4 })
    S().openWizard('g1')
    expect(S().wizard.step).toBeUndefined()
  })
})

describe('realism notice actions', () => {
  const task = (id, o = {}) => ({
    id, title: id, sector: 'mind', threat: 'MEDIUM', recur: 'NONE', days: [], status: 'patrol',
    scheduledFor: null, createdAt: 1, committedAt: 1, createdDate: todayKey(), done: false, ...o,
  })
  it('markRealismShown sets tonight key', () => {
    expect(S().realismShown).toBeNull()
    S().markRealismShown()
    expect(S().realismShown).toBe(todayKey())
  })
  it('moves the newest unscheduled committed one-off to backlog', () => {
    useStore.setState({ tasks: [task('old', { createdAt: 1 }), task('new', { createdAt: 5 }), task('mid', { createdAt: 3 })] })
    expect(S().moveNewestToBacklog()).toBe('new')
    expect(S().tasks.find((t) => t.id === 'new').status).toBe('backlog')
    expect(S().tasks.find((t) => t.id === 'mid').status).toBe('patrol')
  })
  it('never moves routines, scheduled, assigned, done or backlog tasks', () => {
    useStore.setState({
      tasks: [
        task('routine', { createdAt: 9, recur: 'DAILY' }),
        task('sched', { createdAt: 8 }),
        task('assigned', { createdAt: 7, assignedTo: 'x' }),
        task('done', { createdAt: 6, done: true }),
        task('bl', { createdAt: 5, status: 'backlog' }),
        task('ok', { createdAt: 1 }),
      ],
      schedule: { '1-600': 'sched' },
    })
    expect(S().moveNewestToBacklog()).toBe('ok')
    expect(S().moveNewestToBacklog()).toBeNull()
    expect(S().tasks.find((t) => t.id === 'routine').status).toBe('patrol')
    expect(S().tasks.find((t) => t.id === 'sched').status).toBe('patrol')
  })
})
