import { describe, it, expect } from 'vitest'
import { COACH, allCoachLines } from './coachLines'

// He attacks effort, never identity. Whole-word, lowercase.
const BANNED = [
  'worthless', 'kill', 'die', 'dies', 'dying', 'dead', 'death', 'suicide', 'suicidal', 'hurt yourself',
  'ugly', 'fat', 'stupid', 'idiot', 'moron', 'dumb', 'loser',
  'gay', 'bitch', 'slut', 'whore', 'cunt', 'fag', 'retard', 'retarded', 'tranny', 'spaz', 'cripple',
  'mother', 'father', 'mom', 'mum', 'dad', 'wife', 'husband', 'kids', 'family',
  'race', 'god', 'religion', 'girl', 'woman', 'man up',
]
// The user's two references must never show through.
const REFERENCES = ['fletcher', 'whiplash', 'terry', 'jeffords', 'yogurt', 'not quite my tempo', 'tempo', 'good job', 'brooklyn', 'nine-nine', 'drumm']
const INSULTS = ['pathetic', 'soft', 'lazy', 'weak', 'excuses', 'excuse']

const hasWord = (line, w) => new RegExp(`(^|[^a-z])${w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^a-z]|$)`).test(line.toLowerCase())

describe('Voss\'s lines', () => {
  it('meets the minimum line counts', () => {
    Object.entries(COACH.checkin).forEach(([k, v]) => {
      if (k === 'promiseBroken') Object.values(v).forEach((arr) => expect(arr.length).toBeGreaterThanOrEqual(8))
      else expect(v.length, k).toBeGreaterThanOrEqual(8)
    })
    ;['overdue', 'return', 'idle', 'promise'].forEach((k) => expect(COACH.checkin[k]).toBeTruthy())
    ;['starting', 'slacking', 'moreImportant'].forEach((k) => expect(COACH.checkin.promiseBroken[k]).toBeTruthy())
    ;['starting', 'done', 'proveIt', 'slacking', 'slackingWhen', 'moreImportant', 'notOkay'].forEach((k) =>
      expect(COACH.reply[k].length, k).toBeGreaterThanOrEqual(4))
    ;['fury', 'contempt'].forEach((k) => expect(COACH.reckoning[k].length, k).toBeGreaterThanOrEqual(4))
    ;['done', 'fail', 'critical', 'focusDone', 'focusBroke', 'notify', 'generic'].forEach((k) =>
      expect(COACH.toast[k].length, k).toBeGreaterThanOrEqual(4))
  })

  it('no line attacks identity or mentions harm', () => {
    allCoachLines().forEach((line) => BANNED.forEach((w) => expect(hasWord(line, w), `"${w}" in: ${line}`).toBe(false)))
  })

  it('no reference-character names or catchphrases', () => {
    allCoachLines().forEach((line) => REFERENCES.forEach((w) => expect(hasWord(line, w), `"${w}" in: ${line}`).toBe(false)))
  })

  it('replies to notOkay contain no insult', () => {
    COACH.reply.notOkay.forEach((line) => INSULTS.forEach((w) => expect(hasWord(line, w), line).toBe(false)))
  })

  it('placeholders are only {task}, {hours}, {promise}', () => {
    allCoachLines().forEach((line) => {
      const found = line.match(/\{[^}]*\}/g) || []
      found.forEach((p) => expect(['{task}', '{hours}', '{promise}'], line).toContain(p))
    })
  })

  it('every line is a short non-empty string', () => {
    allCoachLines().forEach((line) => {
      expect(typeof line).toBe('string')
      expect(line.trim().length).toBeGreaterThan(0)
      expect(line.length, line).toBeLessThanOrEqual(140)
    })
  })
})
