import { describe, it, expect } from 'vitest'
import { weekKeyOf, nightsBetween, finishProgress, ongoingProgress, nextAction, findGoal } from './goals'
import { capacity, tonightLoad, overload, finishSetupIssue, ongoingTargetHint } from './goals'
import { migrateBoard, failureLink, matchGoal } from './goals'

describe('failureLink', () => {
  const p = { id: 'p', if: 'a', then: 'b' }
  it('returns plans and whether cause matches the obstacle', () => {
    expect(failureLink({ obstacle: { cause: 'frost' }, plans: [p] }, 'frost')).toEqual({ plans: [p], matchesObstacle: true })
    expect(failureLink({ obstacle: { cause: 'frost' }, plans: [p] }, 'lure').matchesObstacle).toBe(false)
  })
  it('is null-safe', () => {
    expect(failureLink(null, 'x')).toEqual({ plans: [], matchesObstacle: false })
  })
})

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
      { id: 'a', goalId: 'g1', threat: 'CRITICAL', done: false, status: 'patrol', createdAt: 1 },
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
    const byThreat = [t('low', 'LOW', 1), t('ark', 'CRITICAL', 2)]
    expect(nextAction(g, byThreat, '2026-12-01').task.id).toBe('ark')
    const byAge = [t('new', 'HIGH', 5), t('old', 'HIGH', 3)]
    expect(nextAction(g, byAge, '2026-12-01').task.id).toBe('old')
  })
  it('ranks backlog tasks after non-backlog ones', () => {
    const tasks = [
      { id: 'a', goalId: 'g1', threat: 'CRITICAL', done: false, status: 'backlog', createdAt: 1 },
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

describe('capacity', () => {
  const log = [{ date: '2026-11-25', count: 4 }, { date: '2026-11-30', count: 2 }, { date: '2026-12-01', count: 9 }]
  it('null with < 7 prior nights', () => expect(capacity(log, '2026-11-26', '2026-12-01')).toBeNull())
  it('means prior nights incl. zero nights, excludes tonight', () =>
    expect(capacity(log, '2026-11-24', '2026-12-01')).toBeCloseTo(6 / 7))
})
describe('tonightLoad', () => {
  const T = '2026-12-01' // Tuesday → weekday 2
  it('counts committed one-offs due by tonight and routines due and not done', () => {
    const tasks = [
      { id: 1, recur: 'NONE', status: 'patrol', done: false },
      { id: 2, recur: 'NONE', status: 'patrol', done: false, scheduledFor: '2026-12-02' },
      { id: 3, recur: 'NONE', status: 'backlog', done: false },
      { id: 4, recur: 'DAILY', status: 'patrol', done: false },
      { id: 5, recur: 'DAILY', status: 'patrol', done: true, lastDoneDate: T },
      { id: 6, recur: 'CUSTOM', days: [1], status: 'patrol', done: false },
      { id: 7, recur: 'NONE', status: 'patrol', done: false, assignedTo: 'Sam' },
    ]
    expect(tonightLoad(tasks, T, 2).map((t) => t.id)).toEqual([1, 4])
  })
  it('excludes backlog routines; includes one-off scheduled for today', () => {
    const tasks = [
      { id: 1, recur: 'DAILY', status: 'backlog', done: false },
      { id: 2, recur: 'NONE', status: 'patrol', done: false, scheduledFor: T },
    ]
    expect(tonightLoad(tasks, T, 2).map((t) => t.id)).toEqual([2])
  })
  it('capacity is null when firstNight is after today', () =>
    expect(capacity([], '2026-12-05', '2026-12-01')).toBeNull())
  it('overload uses floor 3 and ratio 1.2', () => {
    expect(overload(4, null)).toBe(false)
    expect(overload(3, 1)).toBe(false)
    expect(overload(4, 1)).toBe(true)
    expect(overload(6, 5)).toBe(false)
    expect(overload(7, 5)).toBe(true)
  })
})
describe('setup checks', () => {
  it('flags a past deadline', () => expect(finishSetupIssue({ deadline: '2026-11-30', milestones: [] }, '2026-12-01')).toEqual({ kind: 'past' }))
  it('flags > 7 milestones per week and suggests a date', () => {
    const m = Array.from({ length: 15 }, (_, i) => ({ id: i, done: false }))
    expect(finishSetupIssue({ deadline: '2026-12-08', milestones: m }, '2026-12-01')).toEqual({ kind: 'too_dense', suggest: '2026-12-16' })
  })
  it('ongoing hint needs 2 weeks of history and suggests recent+1', () => {
    const c = (d) => ({ sector: 'body', done: true, closedDate: d })
    const closed = ['2026-11-16', '2026-11-18', '2026-11-23'].map(c) // weeks: 2, 1 → avg 1.5 → round 2
    expect(ongoingTargetHint(5, 'body', closed, '2026-11-01', '2026-12-01')).toEqual({ suggest: 3 })
    expect(ongoingTargetHint(4, 'body', closed, '2026-11-01', '2026-12-01')).toBeNull()
    expect(ongoingTargetHint(9, 'body', closed, '2026-11-25', '2026-12-01')).toBeNull()
  })
})

describe('migrateBoard', () => {
  it('migrates cores to paused goals, subs to paid milestones, coreId to goalId', () => {
    const out = migrateBoard({
      boardCores: [{ id: 'c1', title: 'Ship app', sector: 'project', done: false }, { id: 'c2', title: 'Old', sector: 'mind', done: true }],
      boardSubs: [{ id: 's1', title: 'Spec', coreId: 'c1', done: true }],
      tasks: [{ id: 't1', title: 'x', coreId: 'c1' }],
    }, '2026-12-01')
    expect(out.goals[0]).toMatchObject({ id: 'c1', status: 'paused', needsPlan: true, kind: 'finish', milestones: [{ id: 's1', done: true, paid: true, viaTask: false }] })
    expect(out.goals[1]).toMatchObject({ status: 'done', needsPlan: false })
    expect(out.tasks[0]).toEqual({ id: 't1', title: 'x', goalId: 'c1' })
  })

  it('uses the exact goal shape and tolerates missing input', () => {
    const out = migrateBoard({ boardCores: [{ id: 'c1', title: 'A', sector: 'body', done: false }] }, '2026-12-01')
    expect(out.goals[0]).toEqual({
      id: 'c1', title: 'A', sector: 'body', kind: 'finish', outcome: '', obstacle: { text: '', cause: null }, plans: [],
      status: 'paused', statusAt: 0, createdAt: 0, createdDate: '2026-12-01', deadline: null, perWeek: null,
      needsPlan: true, paid: true, weeksPaid: [], milestones: [],
    })
    expect(migrateBoard({}, '2026-12-01')).toEqual({ goals: [], tasks: [], closedTasks: [] })
  })
})

describe('matchGoal', () => {
  const goals = [
    { id: 'a', title: 'Run a 10k', status: 'active' },
    { id: 'b', title: 'Run', status: 'active' },
    { id: 'c', title: 'Read more', status: 'paused' },
    { id: 'd', title: 'Learn Spanish', status: 'active' },
  ]
  it('matches case-insensitively on the title with spaces removed', () => {
    expect(matchGoal('LEARNS', goals).id).toBe('d')
    expect(matchGoal('runa1', goals).id).toBe('a')
  })
  it('picks the shortest title on a tie', () => {
    expect(matchGoal('run', goals).id).toBe('b')
  })
  it('ignores inactive goals and unknown words', () => {
    expect(matchGoal('read', goals)).toBeNull()
    expect(matchGoal('xyz', goals)).toBeNull()
    expect(matchGoal('', goals)).toBeNull()
  })
})
