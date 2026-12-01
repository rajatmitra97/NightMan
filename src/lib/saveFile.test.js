import { it, expect } from 'vitest'
import { normalizeState } from './saveFile'
import { initialData } from '../store'

it('old saves (load or import) come out migrated, and board keys are gone', () => {
  const { data } = normalizeState({ tasks: [{ id: 't1', title: 'x', sector: 'body', threat: 'LOW', coreId: 'c1' }], boardCores: [{ id: 'c1', title: 'Ship', sector: 'body', done: false }], boardSubs: [] }, initialData())
  expect(data.goals).toHaveLength(1)
  expect(data.tasks[0].goalId).toBe('c1')
  expect('coreId' in data.tasks[0]).toBe(false)
  expect('boardCores' in data).toBe(false)
  expect('boardSubs' in data).toBe(false)
})
it('a save that already has goals is not re-migrated', () => {
  const { data } = normalizeState({ goals: [{ id: 'g', title: 'G', kind: 'finish', status: 'active' }], boardCores: [{ id: 'c1', title: 'x' }] }, initialData())
  expect(data.goals.map((g) => g.id)).toEqual(['g'])
})
it('an empty fresh state has goals [] and no board keys', () => {
  const { data } = normalizeState({}, initialData())
  expect(data.goals).toEqual([])
  expect(data.realismShown).toBe(null)
  expect('boardCores' in data).toBe(false)
})
it('board subs keep title and done state', () => {
  const { data } = normalizeState({ boardCores: [{ id: 'c1', title: 'Ship', sector: 'body', done: false }], boardSubs: [{ id: 's1', title: 'Spec', coreId: 'c1', done: true }, { id: 's2', title: 'Orphan', coreId: 'zz', done: true }] }, initialData())
  expect(data.goals[0].milestones).toEqual([{ id: 's1', title: 'Spec', done: true, doneDate: null, paid: true, viaTask: false }])
})
it('closed tasks with coreId get goalId on migration', () => {
  const { data } = normalizeState({ boardCores: [{ id: 'c1', title: 'Ship', sector: 'body', done: false }], closedTasks: [{ id: 'x', title: 'done one', coreId: 'c1', done: true }] }, initialData())
  expect(data.closedTasks[0].goalId).toBe('c1')
  expect('coreId' in data.closedTasks[0]).toBe(false)
})
it('damaged goals are skipped with a warning; missing collections default', () => {
  const ok = { id: 'g', title: 'G', kind: 'finish', status: 'active' }
  const { data, warnings } = normalizeState({ goals: [null, { id: 'x' }, ok] }, initialData())
  expect(data.goals).toHaveLength(1)
  expect(data.goals[0]).toMatchObject({ id: 'g', plans: [], milestones: [], weeksPaid: [], obstacle: { text: '', cause: null } })
  expect(warnings.some((w) => /2 damaged goal/.test(w))).toBe(true)
})
