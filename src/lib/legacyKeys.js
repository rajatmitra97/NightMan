/* ═══════════════════════════════════════════════════════════════════
   LEGACY KEYS — the one place that still knows the pre-Vigil names.
   Saves made before the rebrand live under the old storage keys and use
   the old ids; this module moves them and maps them. Nothing else in
   src/ may use these words (see src/branding.test.js).
   ═══════════════════════════════════════════════════════════════════ */

export const KEYS = { save: 'vigil', preimport: 'vigil-preimport', crash: 'vigil-crashbackup' }
export const LEGACY_KEYS = { save: 'wayneOSv3', preimport: 'wayneOSv3-preimport', crash: 'wayneOSv3-crashbackup' }

// old id → new id, one table per namespace (never mixed)
export const ID_MAPS = {
  rogue: { riddler: 'fog', freeze: 'frost', ivy: 'lure', bane: 'weight' },
  mutation: { freeze: 'frost', riddler: 'fog', scarecrow: 'dread' },
  boss: { bane: 'weight', joker: 'entropy', ras: 'shadow', freeze: 'frost', scarecrow: 'dread' },
  gadget: { batarang: 'star', tumbler: 'rider', cape: 'cloak' },
  mode: { wayne: 'day', batman: 'mask' },
  tab: { cave: 'lair', batcomputer: 'archive', arkham: 'ward', board: 'goals' },
  threat: { ARKHAM: 'CRITICAL' },
}

// top-level save keys that were renamed
export const STATE_KEYS = { harveyDeal: 'wager', lazarus: 'dawn' }
// completionLog entry fields that were renamed
export const LOG_FIELDS = { arkham: 'critical' }
// biometrics fields that were renamed
export const BIOMETRIC_FIELDS = { bacta: 'recovery' }
// task fields that were renamed (open, closed and graveyard tasks)
export const TASK_FIELDS = { lazarusScar: 'dawnScar' }
// the signature older backup files carry
export const LEGACY_SIGNATURE = 'WAYNE-OS-DKP'
// display names stored on the boss and its scars, by new id
export const BOSS_NAMES = { weight: 'The Weight', entropy: 'Entropy', shadow: 'The Shadow', frost: 'The Frost', dread: 'Dread' }

// hand-offs to the retired fictional roster become a neutral helper name
export const SIDEKICK_IDS = { nightwing: 'An ally', batgirl: 'An ally', redhood: 'An ally', robin: 'An ally', oracle: 'An ally' }

// What this page load actually copied: { [key]: the exact value copied }.
let copiedThisLoad = {}

// Copy each legacy key into its new key when the new one is still empty.
// A key only counts as moved once the copy reads back identical. The legacy
// copy stays until dropLegacyKeys() runs after a good load.
export function moveLegacyKeys(storage = globalThis.localStorage) {
  copiedThisLoad = {}
  const moved = []
  for (const k of Object.keys(KEYS)) {
    try {
      const old = storage.getItem(LEGACY_KEYS[k])
      if (old == null || storage.getItem(KEYS[k]) != null) continue
      storage.setItem(KEYS[k], old)
      if (storage.getItem(KEYS[k]) !== old) continue // copy did not land intact
      copiedThisLoad[k] = old
      moved.push(k)
    } catch (e) {
      /* storage full or unavailable — leave this key where it is */
    }
  }
  return { moved }
}

// Drop a legacy key only if THIS load copied it and nothing has written to
// it since (an old-build tab may still be saving there). Anything else stays.
export function dropLegacyKeys(storage = globalThis.localStorage, moved = Object.keys(copiedThisLoad)) {
  for (const k of moved) {
    try {
      if (!(k in copiedThisLoad)) continue
      if (storage.getItem(KEYS[k]) == null) continue
      if (storage.getItem(LEGACY_KEYS[k]) !== copiedThisLoad[k]) continue
      storage.removeItem(LEGACY_KEYS[k])
    } catch (e) {
      /* storage unavailable */
    }
  }
}
