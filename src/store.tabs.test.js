import { describe, it, expect, beforeEach } from 'vitest'
import { useStore, initialData, todayKey, shiftKey } from './store'
import { normalizeTab, TABS } from './constants'
import { normalizeState } from './lib/saveFile'

const S = () => useStore.getState()
beforeEach(() => useStore.setState({ ...initialData(), toasts: [] }))

describe('tabs', () => {
  it('there are three tabs', () => {
    expect(TABS.map((t) => t.id)).toEqual(['today', 'goals', 'you'])
    expect(initialData().activeTab).toBe('today')
  })

  it('normalizeTab maps old tabs', () => {
    expect(normalizeTab('today')).toBe('today')
    expect(normalizeTab('goals')).toBe('goals')
    expect(normalizeTab('you')).toBe('you')
    expect(normalizeTab('mission')).toBe('today')
    expect(normalizeTab('board')).toBe('goals')
    expect(normalizeTab('lair')).toBe('you')
    expect(normalizeTab('archive')).toBe('you')
    expect(normalizeTab('ward')).toBe('you')
    expect(normalizeTab('nope')).toBe('today')
    expect(normalizeTab(undefined)).toBe('today')
  })

  it('an old save on the archive tab opens on You', () => {
    expect(normalizeState({ ...initialData(), activeTab: 'archive' }, initialData()).data.activeTab).toBe('you')
  })

  it('setTab normalises', () => {
    S().setTab('lair')
    expect(S().activeTab).toBe('you')
  })
})

describe('deferTask', () => {
  const add = (o = {}) => {
    const id = S().addTask({ title: 'Thing', sector: 'mind', threat: 'MEDIUM', ...o })
    return id
  }

  it('deferTask moves a one-off to tomorrow and clears penalized', () => {
    const id = add()
    useStore.setState((st) => ({ tasks: st.tasks.map((t) => (t.id === id ? { ...t, createdDate: shiftKey(todayKey(), -2), penalized: true } : t)) }))
    S().deferTask(id)
    const t = S().tasks.find((x) => x.id === id)
    expect(t.scheduledFor).toBe(shiftKey(todayKey(), 1))
    expect(t.penalized).toBe(false)
  })

  it('deferTask on a routine keeps its recurrence', () => {
    const id = add({ recur: 'DAILY' })
    S().deferTask(id)
    const t = S().tasks.find((x) => x.id === id)
    expect(t).toMatchObject({ recur: 'DAILY', scheduledFor: null, skippedOn: todayKey() })
    // the next night re-arms it as usual
    useStore.setState({ lastSeen: shiftKey(todayKey(), -1) })
    S().rolloverCheck()
    expect(S().tasks.find((x) => x.id === id).recur).toBe('DAILY')
  })

  it('Later on a routine is not charged as a missed routine overnight', () => {
    const id = add({ recur: 'DAILY', threat: 'HIGH' })
    useStore.setState((st) => ({
      sectors: { ...st.sectors, mind: { xp: 30, lvl: 5 } },
      tasks: st.tasks.map((t) => (t.id === id ? { ...t, createdDate: shiftKey(todayKey(), -3) } : t)),
    }))
    // deferred last night (skippedOn = last night), and that night has now ended
    const lastNight = shiftKey(todayKey(), -1)
    useStore.setState((st) => ({ lastSeen: lastNight, tasks: st.tasks.map((t) => (t.id === id ? { ...t, skippedOn: lastNight } : t)) }))
    S().rolloverCheck()
    expect(S().sectors.mind).toEqual({ xp: 30, lvl: 5 })
    expect(S().closedTasks.some((c) => c.srcId === id && c.failed)).toBe(false)
  })
})
