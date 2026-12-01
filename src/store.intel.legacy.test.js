import { it, expect } from 'vitest'
import { parseIntel } from './store'

// Muscle memory from before the rebrand: the old threat token is no longer
// a command, so it stays in the title instead of silently setting a threat.
it('the retired !arkham token is left in the title', () => {
  const r = parseIntel('fix the roof !arkham')
  expect(r.threat).toBeNull()
  expect(r.title).toContain('!arkham')
})
