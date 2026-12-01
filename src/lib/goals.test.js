import { describe, it, expect } from 'vitest'
import { weekKeyOf, nightsBetween, finishProgress, ongoingProgress, nextAction, findGoal } from './goals'

const ms = (n, done = 0) => Array.from({ length: n }, (_, i) => ({ id: 'm' + i, title: 'M' + i, done: i < done }))

describe('weeks', () => {
  it('Monday night belongs to its own week; Sunday to the previous Monday', () => {
    expect(weekKeyOf('2026-11-30')).toBe('2026-11-30') // Mon
    expect(weekKeyOf('2026-12-06')).toBe('2026-11-30') // Sun
    expect(weekKeyOf('2026-11-29')).toBe('2026-11-23') // Sun before
  })
  it('counts nights', () => expect(nightsBetween('2026-11-28', '2026-12-01')).toBe(3))
})

describe('finishProgress', () => {
  const g = { kind: 'finish', createdDate: '2026-11-01', deadline: '2026-11-11', milestones: ms(4, 2) }
  it('on track within 10% slack', () =>
    expect(finishProgress(g, '2026-11-06')).toMatchObject({ done: 2, total: 4, fraction: 0.5, expected: 0.5, state: 'on_track' }))
  it('behind when more than 10% under pace', () =>
    expect(finishProgress(g, '2026-11-08').state).toBe('behind'))
  it('overdue after deadline with open milestones', () =>
    expect(finishProgress(g, '2026-11-12').state).toBe('overdue'))
  it('no_milestones when empty', () =>
    expect(finishProgress({ ...g, milestones: [] }, '2026-11-06')).toMatchObject({ fraction: null, state: 'no_milestones' }))
  it('deadline equal to createdDate does not divide by zero', () =>
    expect(finishProgress({ ...g, deadline: '2026-11-01' }, '2026-11-01').expected).toBe(1))
  it('missing deadline gives no_deadline, but no_milestones wins', () => {
    expect(finishProgress({ ...g, deadline: null }, '2026-11-06')).toMatchObject({ expected: null, state: 'no_deadline', done: 2, total: 4 })
    expect(finishProgress({ ...g, deadline: null, milestones: [] }, '2026-11-06').state).toBe('no_milestones')
  })
})

describe('ongoingProgress', () => {
  const g = { id: 'g1', kind: 'ongoing', perWeek: 3, createdDate: '2026-11-02' }
  const c = (date, goalId = 'g1') => ({ goalId, done: true, closedDate: date })
  it('counts linked completions in the current night-week only', () => {
    const closed = [c('2026-11-30'), c('2026-12-01'), c('2026-11-29'), c('2026-12-01', 'other'), { goalId: 'g1', failed: true, closedDate: '2026-12-01' }]
    expect(ongoingProgress(g, closed, '2026-12-01')).toMatchObject({ thisWeek: 2, target: 3 })
  })
  it('consistency covers the last 4 full weeks, or fewer since creation', () => {
    const closed = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-16'].map((d) => c(d))
    expect(ongoingProgress(g, closed, '2026-12-01').consistency).toEqual({ met: 1, of: 4 })
    expect(ongoingProgress({ ...g, createdDate: '2026-11-20' }, closed, '2026-12-01').consistency).toEqual({ met: 1, of: 2 })
  })
})

describe('nextAction', () => {
  const g = { id: 'g1', milestones: [{ id: 'm1', title: 'Buy shoes', done: false }] }
  it('prefers a linked task scheduled tonight, then threat order', () => {
    const tasks = [
      { id: 'a', goalId: 'g1', threat: 'ARKHAM', done: false, status: 'patrol', createdAt: 1 },
      { id: 'b', goalId: 'g1', threat: 'LOW', done: false, status: 'patrol', scheduledFor: '2026-12-01', createdAt: 2 },
    ]
    expect(nextAction(g, tasks, '2026-12-01')).toEqual({ kind: 'task', task: tasks[1] })
  })
  it('falls back to the first open milestone, then none', () => {
    expect(nextAction(g, [], '2026-12-01')).toEqual({ kind: 'milestone', milestone: g.milestones[0] })
    expect(nextAction({ id: 'g1', milestones: [] }, [], '2026-12-01')).toEqual({ kind: 'none' })
  })
  it('ignores tasks of other or missing goals', () =>
    expect(nextAction({ id: 'g1', milestones: [] }, [{ id: 'x', goalId: 'gone', done: false, threat: 'LOW' }], '2026-12-01').kind).toBe('none'))
  it('breaks ties by threat order, then createdAt', () => {
    const t = (id, threat, createdAt) => ({ id, goalId: 'g1', threat, done: false, status: 'patrol', createdAt })
    const byThreat = [t('low', 'LOW', 1), t('ark', 'ARKHAM', 2)]
    expect(nextAction(g, byThreat, '2026-12-01').task.id).toBe('ark')
    const byAge = [t('new', 'HIGH', 5), t('old', 'HIGH', 3)]
    expect(nextAction(g, byAge, '2026-12-01').task.id).toBe('old')
  })
  it('ranks backlog tasks after non-backlog ones', () => {
    const tasks = [
      { id: 'a', goalId: 'g1', threat: 'ARKHAM', done: false, status: 'backlog', createdAt: 1 },
      { id: 'b', goalId: 'g1', threat: 'LOW', done: false, status: 'patrol', createdAt: 2 },
    ]
    expect(nextAction(g, tasks, '2026-12-01')).toEqual({ kind: 'task', task: tasks[1] })
  })
})

describe('findGoal', () => {
  const goals = [{ id: 'a' }, { id: 'b' }]
  it('hits, misses, and tolerates a null list', () => {
    expect(findGoal(goals, 'b')).toBe(goals[1])
    expect(findGoal(goals, 'zzz')).toBeNull()
    expect(findGoal(null, 'a')).toBeNull()
  })
})
