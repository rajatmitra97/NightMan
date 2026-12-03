import { it, expect } from 'vitest'
import { normalizeState, readSaveText, migrateLegacyIds } from './saveFile'
import { initialData } from '../store'

// A save written before the rebrand: every DC-named id and key in one place.
const legacy = () => ({
  mode: 'batman',
  rogueStats: { riddler: 2, freeze: 1, ivy: 0, bane: 3 },
  tasks: [
    { id: 't1', title: 'Case', sector: 'body', threat: 'ARKHAM', recur: 'NONE', days: [], status: 'patrol', createdAt: 1, done: false, mutation: 'scarecrow' },
  ],
  closedTasks: [{ id: 'c1', title: 'Old', sector: 'mind', threat: 'ARKHAM', failed: true, rogue: 'ivy', closedDate: '2026-11-30' }],
  completionLog: [{ date: '2026-11-30', points: 40, count: 1, arkham: 2 }],
  boss: { id: 'joker', name: 'The Joker', hp: 300, maxHp: 1200, weekKey: '2026-11-30' },
  bossScars: [{ id: 'bane', name: 'Bane', week: '2026-11-23' }],
  gadgets: ['batarang', 'grapnel'],
  activeTab: 'batcomputer',
  harveyDeal: { state: 'offered', offeredOn: '2026-11-30', sector: 'mind' },
  lazarus: { scars: ['2026-10-01'] },
  biometrics: { date: '2026-11-30', sleep: 4, soreness: 8, bacta: true },
  goals: [{ id: 'g1', title: 'Run', kind: 'ongoing', status: 'active', obstacle: { text: 'phone', cause: 'riddler' }, plans: [], milestones: [] }],
})

it('maps every stored DC id and key to its new name', () => {
  const { data } = normalizeState(legacy(), initialData())
  expect(data.mode).toBe('mask')
  expect(data.rogueStats).toEqual({ fog: 2, frost: 1, lure: 0, weight: 3 })
  expect(data.tasks[0].threat).toBe('CRITICAL')
  expect(data.tasks[0].mutation).toBe('dread')
  expect(data.closedTasks[0]).toMatchObject({ threat: 'CRITICAL', rogue: 'lure' })
  expect(data.completionLog[0].critical).toBe(2)
  expect('arkham' in data.completionLog[0]).toBe(false)
  expect(data.boss).toMatchObject({ id: 'entropy', name: 'Entropy' })
  expect(data.bossScars[0]).toMatchObject({ id: 'weight', name: 'The Weight' })
  expect(data.gadgets).toEqual(['star', 'grapnel'])
  expect(data.activeTab).toBe('you') // old tab → archive → the You tab
  expect(data.wager).toBeNull() // the Wager is retired (lib/retire.js)
  expect(data.dawn).toEqual({ scars: ['2026-10-01'] })
  expect('harveyDeal' in data).toBe(false)
  expect('lazarus' in data).toBe(false)
  expect(data.goals[0].obstacle.cause).toBe('fog')
  expect(data.biometrics).toEqual({ date: '2026-11-30', sleep: 4, soreness: 8, recovery: true })
})

it('gives a save without an identity the default, not yet onboarded', () => {
  const { data } = normalizeState(legacy(), initialData())
  expect(data.identity).toEqual({ name: 'The Vigilant', emblem: 'lantern', accent: '#D73423', onboarded: false })
})

it('keeps an existing identity', () => {
  const id = { name: 'Nightjar', emblem: 'owl', accent: '#3fb8c9', onboarded: true }
  const { data } = normalizeState({ ...legacy(), identity: id }, initialData())
  expect(data.identity).toEqual(id)
})

it('is idempotent: migrating an already-migrated save changes nothing', () => {
  const once = normalizeState(legacy(), initialData()).data
  const twice = normalizeState(once, initialData()).data
  expect(twice).toEqual(once)
  expect(migrateLegacyIds(once)).toEqual(once)
})

it('migrates an exported legacy backup file the same way', () => {
  const file = JSON.stringify({ _signature: 'WAYNE-OS-DKP', data: legacy() })
  const r = readSaveText(file, initialData())
  expect(r.ok).toBe(true)
  expect(r.data.mode).toBe('mask')
  expect(r.data.boss.id).toBe('entropy')
})

it('migrates graveyard threats so a revived case never carries a retired threat', () => {
  const { data } = normalizeState({ ...legacy(), graveyard: [{ id: 'gv', title: 'Old', sector: 'body', threat: 'ARKHAM', failedAt: 1 }] }, initialData())
  expect(data.graveyard[0].threat).toBe('CRITICAL')
})

it('refreshes the weekly boss tag and colour from the new roster', () => {
  const save = { ...legacy(), boss: { id: 'joker', name: 'The Joker', tag: 'AGENT OF CHAOS', color: '#39ff14', hp: 10, maxHp: 1200 } }
  const { data } = normalizeState(save, initialData())
  expect(data.boss.tag).toBe('THE SLOW UNRAVELLING')
})

it('renames the revive scar on open and closed tasks', () => {
  const save = legacy()
  save.tasks[0].lazarusScar = true
  save.closedTasks[0].lazarusScar = true
  const { data } = normalizeState(save, initialData())
  expect(data.tasks[0]).toMatchObject({ dawnScar: true })
  expect('lazarusScar' in data.tasks[0]).toBe(false)
  expect(data.closedTasks[0].dawnScar).toBe(true)
})
