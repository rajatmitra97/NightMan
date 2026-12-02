import { it, expect, beforeEach } from 'vitest'
import { useStore, initialData } from './store'

beforeEach(() => useStore.setState(initialData()))

// A task with a threat the app does not know crashes the sort on every load,
// so intake must never store one, whatever path it came from.
it('addTask falls back to MEDIUM for an unknown threat', () => {
  const id = useStore.getState().addTask({ title: 'Ghost threat', sector: 'body', threat: 'NOPE' })
  const t = useStore.getState().tasks.find((x) => x.id === id)
  expect(t.threat).toBe('MEDIUM')
})

it('reviving a graveyard case with an unknown threat does not crash and scars the revived task', () => {
  useStore.setState({ coins: 1000, graveyard: [{ id: 'gv', title: 'Old case', sector: 'body', threat: 'NOPE', streakAtFail: 0, failedAt: 1 }] })
  expect(useStore.getState().reviveFromGraveyard('gv')).toBe(true)
  const t = useStore.getState().tasks.find((x) => x.title === 'Old case')
  expect(t).toMatchObject({ threat: 'MEDIUM', dawnScar: true })
})
