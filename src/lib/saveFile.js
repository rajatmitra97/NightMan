/* ═══════════════════════════════════════════════════════════════════
   THE VAULT — save-file reading and validation.
   A save is never trusted blindly: it is unwrapped, checked key by key
   against the defaults, and summarised so the user can confirm before
   anything is replaced. Pure functions, no store access.
   ═══════════════════════════════════════════════════════════════════ */
import { SECTORS, SECTOR_ORDER, THREAT, LEVELS_PER_SECTOR, GOAL_KINDS, BOSSES, normalizeTab } from '../constants'

import { migrateBoard } from './goals'
import { retireFeatures } from './retire'
import { ID_MAPS, STATE_KEYS, LOG_FIELDS, BIOMETRIC_FIELDS, TASK_FIELDS, LEGACY_SIGNATURE, BOSS_NAMES, SIDEKICK_IDS } from './legacyKeys'

export const SAVE_SIGNATURE = 'VIGIL'
const SIGNATURES = [SAVE_SIGNATURE, LEGACY_SIGNATURE]

// old → new through one map; values already new (or unknown) pass through,
// so running this twice changes nothing.
const remap = (map, v) => (typeof v === 'string' && map[v] ? map[v] : v)
const renameKeys = (map, obj) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [map[k] || k, v]))

// Map every pre-rebrand id and key in a raw save to its new name. Pure and
// idempotent; runs before validation so tasks keep a threat it recognises.
export function migrateLegacyIds(input) {
  if (!isObj(input)) return input
  const out = { ...input }
  Object.entries(STATE_KEYS).forEach(([old, nu]) => {
    if (old in out) {
      if (!(nu in out)) out[nu] = out[old]
      delete out[old]
    }
  })
  out.mode = remap(ID_MAPS.mode, out.mode)
  out.activeTab = normalizeTab(remap(ID_MAPS.tab, out.activeTab))
  if (isObj(out.rogueStats)) out.rogueStats = renameKeys(ID_MAPS.rogue, out.rogueStats)
  const fixTask = (t) => {
    if (!isObj(t)) return t
    const n = { ...renameKeys(TASK_FIELDS, t), threat: remap(ID_MAPS.threat, t.threat) }
    if ('rogue' in t) n.rogue = remap(ID_MAPS.rogue, t.rogue)
    if ('mutation' in t) n.mutation = remap(ID_MAPS.mutation, t.mutation)
    return n
  }
  if (Array.isArray(out.tasks)) out.tasks = out.tasks.map(fixTask)
  if (Array.isArray(out.closedTasks)) out.closedTasks = out.closedTasks.map(fixTask)
  if (Array.isArray(out.graveyard)) out.graveyard = out.graveyard.map(fixTask)
  if (Array.isArray(out.completionLog))
    out.completionLog = out.completionLog.map((d) => (isObj(d) ? renameKeys(LOG_FIELDS, d) : d))
  const fixBoss = (b) => {
    if (!isObj(b)) return b
    const id = remap(ID_MAPS.boss, b.id)
    if (id === b.id) return b
    // a renamed boss takes its new name, tag and colour from the current roster
    const fresh = BOSSES.find((x) => x.id === id)
    return { ...b, id, name: BOSS_NAMES[id] || b.name, ...(fresh && 'tag' in b ? { tag: fresh.tag } : {}), ...(fresh && 'color' in b ? { color: fresh.color } : {}) }
  }
  out.boss = fixBoss(out.boss)
  if (Array.isArray(out.bossScars)) out.bossScars = out.bossScars.map(fixBoss)
  if (isObj(out.biometrics)) out.biometrics = renameKeys(BIOMETRIC_FIELDS, out.biometrics)
  if (Array.isArray(out.gadgets)) out.gadgets = out.gadgets.map((g) => remap(ID_MAPS.gadget, g))
  if (Array.isArray(out.goals))
    out.goals = out.goals.map((g) =>
      isObj(g) && isObj(g.obstacle) ? { ...g, obstacle: { ...g.obstacle, cause: remap(ID_MAPS.rogue, g.obstacle.cause) } } : g
    )
  return out
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)
const finite = (n) => typeof n === 'number' && Number.isFinite(n)

// Accepts an exported file ({_signature, data}), a raw localStorage blob
// ({state, version}) or a bare state object. Returns the state object or null.
export function unwrapSave(parsed) {
  if (!isObj(parsed)) return null
  if (isObj(parsed.data) && (SIGNATURES.includes(parsed._signature) || parsed.exportedAt)) return parsed.data
  if (isObj(parsed.state) && 'version' in parsed) return parsed.state
  return parsed
}

const validTask = (t) =>
  isObj(t) &&
  typeof t.id === 'string' &&
  typeof t.title === 'string' &&
  t.title.trim() !== '' &&
  !!SECTORS[t.sector] &&
  !!THREAT[t.threat]

function cleanSectors(raw, fallback) {
  const out = { ...fallback }
  if (!isObj(raw)) return out
  SECTOR_ORDER.forEach((k) => {
    const s = raw[k]
    if (isObj(s) && finite(s.xp) && finite(s.lvl)) {
      out[k] = {
        xp: Math.max(0, s.xp),
        lvl: Math.min(LEVELS_PER_SECTOR, Math.max(0, Math.round(s.lvl))),
      }
    }
  })
  return out
}

// Normalise any (possibly old or partial) state against the defaults.
// Unknown keys are dropped; wrong-typed keys fall back to their default.
export function normalizeState(input, defaults) {
  const warnings = []
  const data = {}
  const src = isObj(input) ? migrateLegacyIds(input) : {}
  Object.keys(defaults).forEach((k) => {
    const def = defaults[k]
    if (!(k in src) || src[k] === undefined) {
      data[k] = def
      return
    }
    const v = src[k]
    // keys whose default is null may hold a value of any non-function kind
    if (def === null) {
      data[k] = typeof v === 'function' ? null : v
      return
    }
    if (kindOf(v) !== kindOf(def)) {
      warnings.push(`${k} had the wrong type and was reset`)
      data[k] = def
      return
    }
    data[k] = v
  })
  data.sectors = cleanSectors(src.sectors, defaults.sectors)
  data.coins = finite(data.coins) ? Math.max(0, Math.round(data.coins)) : 0

  const tasks = Array.isArray(src.tasks) ? src.tasks : []
  data.tasks = tasks.filter(validTask).map((t) => {
    // v1 → v2: cases "delegated" to the retired fictional roster keep a name
    if (t.assignedTo && SIDEKICK_IDS[t.assignedTo])
      return { ...t, assignedTo: SIDEKICK_IDS[t.assignedTo], followUpOn: t.followUpOn || null }
    return t
  })
  const droppedTasks = tasks.length - data.tasks.length
  if (droppedTasks) warnings.push(`${droppedTasks} damaged open case(s) skipped`)

  // Detective Board → goals. Board keys are not in the defaults any more, so
  // they must be read from the raw input here, before they are dropped.
  const closed = Array.isArray(src.closedTasks) ? src.closedTasks : []
  data.closedTasks = closed.filter((t) => isObj(t) && typeof t.title === 'string')
  if (Array.isArray(src.boardCores) && !Array.isArray(src.goals)) {
    ;({ goals: data.goals, tasks: data.tasks, closedTasks: data.closedTasks } = migrateBoard(
      { boardCores: src.boardCores, boardSubs: Array.isArray(src.boardSubs) ? src.boardSubs : [], tasks: data.tasks, closedTasks: data.closedTasks },
      defaults.lastSeen
    ))
  }

  // Goals: drop damaged entries, default the collections the UI iterates over.
  const rawGoals = Array.isArray(data.goals) ? data.goals : []
  data.goals = rawGoals
    .filter((g) => isObj(g) && typeof g.id === 'string' && typeof g.title === 'string' && g.title.trim() !== ''
      && GOAL_KINDS.includes(g.kind) && ['active', 'paused', 'done', 'dropped'].includes(g.status))
    .map((g) => ({
      ...g,
      milestones: Array.isArray(g.milestones) ? g.milestones : [],
      plans: Array.isArray(g.plans) ? g.plans : [],
      weeksPaid: Array.isArray(g.weeksPaid) ? g.weeksPaid : [],
      obstacle: isObj(g.obstacle) ? g.obstacle : { text: '', cause: null },
    }))
  if (rawGoals.length - data.goals.length) warnings.push(`${rawGoals.length - data.goals.length} damaged goal(s) skipped`)

  data.completionLog = (Array.isArray(src.completionLog) ? src.completionLog : []).filter(
    (d) => isObj(d) && typeof d.date === 'string' && finite(d.points)
  )
  // an in-flight focus session would be punished as "broken" on load
  data.focus = null
  // the Coach: fill missing fields, keep only well-formed promises
  if (isObj(defaults.coach)) {
    const c = isObj(data.coach) ? data.coach : {}
    data.coach = {
      ...defaults.coach,
      ...c,
      promises: (Array.isArray(c.promises) ? c.promises : [])
        .filter((p) => isObj(p) && typeof p.id === 'string' && typeof p.taskId === 'string')
        .slice(0, 30),
    }
  }
  // v1 → v2: a pending the Wager coin toss becomes an offer of the Wager
  if (src.pendingTwoFace === true && 'wager' in defaults && !data.wager)
    data.wager = { state: 'offered', offeredOn: defaults.lastSeen, sector: 'mind' }
  return { data: retireFeatures(data), warnings, droppedTasks }
}

// Read a save file's text. Returns { ok, data, summary, warnings, error }.
export function readSaveText(text, defaults) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch (e) {
    return { ok: false, error: 'This file is not readable JSON. It may be corrupted.' }
  }
  const state = unwrapSave(parsed)
  if (!state || (!('sectors' in state) && !('tasks' in state))) {
    return { ok: false, error: 'This file is not a Vigil save.' }
  }
  const { data, warnings, droppedTasks } = normalizeState(state, defaults)
  const composite = SECTOR_ORDER.reduce((n, k) => n + (data.sectors[k]?.lvl || 0), 0)
  return {
    ok: true,
    data,
    warnings,
    summary: {
      exportedAt: isObj(parsed) && typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
      firstNight: data.firstNight,
      openCases: data.tasks.filter((t) => !t.done).length,
      closedCases: data.closedTasks.filter((t) => !t.failed).length,
      coins: data.coins,
      streak: finite(data.streak) ? data.streak : 0,
      composite,
      droppedTasks,
    },
  }
}

// Wrap a state slice as a downloadable save-file string.
export function buildSaveText(stateSlice) {
  return JSON.stringify(
    { _signature: SAVE_SIGNATURE, exportedAt: new Date().toISOString(), data: stateSlice },
    null,
    2
  )
}

// Trigger a browser download of some text.
export function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
