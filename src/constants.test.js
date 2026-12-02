import { it, expect } from 'vitest'
import { UPGRADES, SECTOR_ORDER, LEVELS_PER_SECTOR } from './constants'

// Every level-up names a rung, so each ladder needs exactly one per level.
it('every sector ladder has one rung per level, none blank', () => {
  for (const k of SECTOR_ORDER) {
    expect(UPGRADES[k], k).toHaveLength(LEVELS_PER_SECTOR)
    expect(UPGRADES[k].every((r) => typeof r === 'string' && r.trim() !== ''), k).toBe(true)
  }
})
