import { describe, it, expect, beforeEach } from 'vitest'
import { useStore, initialData, PERSISTED_KEYS, shouldOnboard, selectStage } from './store'
import { EMBLEMS, ACCENTS, STAGES } from './constants'

const st = () => useStore.getState()
beforeEach(() => useStore.setState({ ...initialData(), identityOpen: false }))

describe('identity', () => {
  it('ships 6 emblems and 5 accents', () => {
    expect(EMBLEMS).toEqual(['lantern', 'keystone', 'compass', 'owl', 'crescent', 'feather'])
    expect(ACCENTS).toEqual(['#D73423', '#3fb8c9', '#d9a441', '#8bc34a', '#b388ff'])
  })

  it('a new save starts with the default identity, not onboarded', () => {
    expect(st().identity).toEqual({ name: 'The Vigilant', emblem: 'lantern', accent: '#D73423', onboarded: false })
    expect(shouldOnboard(st())).toBe(true)
  })

  it('setIdentity validates the name, emblem and accent', () => {
    expect(st().setIdentity({ name: 'X', emblem: 'owl', accent: '#3fb8c9' })).toEqual({ ok: false, reason: 'name' })
    expect(st().setIdentity({ name: 'x'.repeat(25), emblem: 'owl', accent: '#3fb8c9' })).toEqual({ ok: false, reason: 'name' })
    expect(st().setIdentity({ name: 'Nightjar', emblem: 'bat', accent: '#3fb8c9' })).toEqual({ ok: false, reason: 'emblem' })
    expect(st().setIdentity({ name: 'Nightjar', emblem: 'owl', accent: '#000000' })).toEqual({ ok: false, reason: 'accent' })
    expect(st().identity.onboarded).toBe(false)
  })

  it('setIdentity saves a trimmed name and marks onboarded', () => {
    expect(st().setIdentity({ name: '  Nightjar  ', emblem: 'owl', accent: '#3fb8c9' })).toEqual({ ok: true })
    expect(st().identity).toEqual({ name: 'Nightjar', emblem: 'owl', accent: '#3fb8c9', onboarded: true })
    expect(shouldOnboard(st())).toBe(false)
  })

  it('skipIdentity keeps the defaults and marks onboarded', () => {
    st().skipIdentity()
    expect(st().identity).toEqual({ name: 'The Vigilant', emblem: 'lantern', accent: '#D73423', onboarded: true })
  })

  it('openIdentity / closeIdentity toggle a flag that is never persisted', () => {
    st().openIdentity()
    expect(st().identityOpen).toBe(true)
    st().closeIdentity()
    expect(st().identityOpen).toBe(false)
    expect(PERSISTED_KEYS).not.toContain('identityOpen')
  })

  it('the final stage carries the alter-ego name', () => {
    st().setIdentity({ name: 'Nightjar', emblem: 'owl', accent: '#3fb8c9' })
    const last = STAGES[STAGES.length - 1]
    expect(selectStage(st(), last.at)).toMatchObject({ codename: 'NIGHTJAR' })
    expect(selectStage(st(), 0).codename).toBe(STAGES[0].codename)
  })
})
