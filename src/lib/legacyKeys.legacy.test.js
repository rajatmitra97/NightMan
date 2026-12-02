import { describe, it, expect } from 'vitest'
import { KEYS, LEGACY_KEYS, ID_MAPS, moveLegacyKeys, dropLegacyKeys } from './legacyKeys'

const mem = (init = {}) => {
  const m = new Map(Object.entries(init))
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    dump: () => Object.fromEntries(m),
  }
}

describe('storage keys', () => {
  it('names the new and legacy keys', () => {
    expect(KEYS).toEqual({ save: 'vigil', preimport: 'vigil-preimport', crash: 'vigil-crashbackup' })
    expect(LEGACY_KEYS).toEqual({ save: 'wayneOSv3', preimport: 'wayneOSv3-preimport', crash: 'wayneOSv3-crashbackup' })
  })

  it('copies legacy keys to empty new keys and keeps the legacy copy', () => {
    const s = mem({ wayneOSv3: 'A', 'wayneOSv3-preimport': 'B' })
    const { moved } = moveLegacyKeys(s)
    expect(moved.sort()).toEqual(['preimport', 'save'])
    expect(s.dump()).toMatchObject({ vigil: 'A', 'vigil-preimport': 'B', wayneOSv3: 'A' })
  })

  it('never overwrites an existing new key', () => {
    const s = mem({ wayneOSv3: 'OLD', vigil: 'NEW' })
    expect(moveLegacyKeys(s).moved).toEqual([])
    expect(s.getItem('vigil')).toBe('NEW')
  })

  it('drops every legacy key this load copied, and nothing else', () => {
    const s = mem({ wayneOSv3: 'A', 'wayneOSv3-crashbackup': 'C', 'vigil-preimport': 'P', 'wayneOSv3-preimport': 'OLD-P' })
    const { moved } = moveLegacyKeys(s)
    dropLegacyKeys(s, moved)
    expect(s.dump()).toEqual({ vigil: 'A', 'vigil-crashbackup': 'C', 'vigil-preimport': 'P', 'wayneOSv3-preimport': 'OLD-P' })
  })

  it('survives storage that throws', () => {
    const bad = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') }, removeItem: () => {} }
    expect(moveLegacyKeys(bad)).toEqual({ moved: [] })
    expect(() => dropLegacyKeys(bad)).not.toThrow()
  })
})

describe('dropLegacyKeys only drops what this load copied', () => {
  it('keeps an old key whose copy was skipped because the new key already existed', () => {
    const s = mem({ wayneOSv3: 'NEWER-FROM-OLD-TAB', vigil: 'A' })
    const { moved } = moveLegacyKeys(s)
    dropLegacyKeys(s, moved)
    expect(s.getItem('wayneOSv3')).toBe('NEWER-FROM-OLD-TAB')
  })
  it('keeps the old key when the copy failed (storage full)', () => {
    const s = mem({ wayneOSv3: 'A' })
    const full = { ...s, setItem: () => { throw new Error('QuotaExceededError') } }
    const { moved } = moveLegacyKeys(full)
    expect(moved).toEqual([])
    s.setItem('vigil', 'BLANK') // the store later writes a fresh save
    dropLegacyKeys(s, moved)
    expect(s.getItem('wayneOSv3')).toBe('A')
  })
  it('keeps the old key when an old tab wrote to it after the copy', () => {
    const s = mem({ wayneOSv3: 'A' })
    const { moved } = moveLegacyKeys(s)
    s.setItem('wayneOSv3', 'A-PLUS-NEW-WORK') // old build still open in another tab
    dropLegacyKeys(s, moved)
    expect(s.getItem('wayneOSv3')).toBe('A-PLUS-NEW-WORK')
  })
  it('drops a key that was copied this load and still matches', () => {
    const s = mem({ wayneOSv3: 'A' })
    const { moved } = moveLegacyKeys(s)
    dropLegacyKeys(s, moved)
    expect(s.getItem('wayneOSv3')).toBeNull()
  })
})

describe('ID_MAPS', () => {
  it('matches the spec tables', () => {
    expect(ID_MAPS).toEqual({
      rogue: { riddler: 'fog', freeze: 'frost', ivy: 'lure', bane: 'weight' },
      mutation: { freeze: 'frost', riddler: 'fog', scarecrow: 'dread' },
      boss: { bane: 'weight', joker: 'entropy', ras: 'shadow', freeze: 'frost', scarecrow: 'dread' },
      gadget: { batarang: 'star', tumbler: 'rider', cape: 'cloak' },
      mode: { wayne: 'day', batman: 'mask' },
      tab: { cave: 'lair', batcomputer: 'archive', arkham: 'ward', board: 'goals' },
      threat: { ARKHAM: 'CRITICAL' },
    })
  })
})
