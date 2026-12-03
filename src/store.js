/* ═══════════════════════════════════════════════════════════════════
   VIGIL  ·  global state
   Zustand + persist middleware. localStorage key: 'vigil' (see lib/legacyKeys.js).
   Owns: persistence, XP/levels, Marks, threat-sorted tasks,
   patrol-route regeneration at the night boundary, history log,
   the Beacon, and the Keeper comms (the single alert queue).
   ═══════════════════════════════════════════════════════════════════ */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { buildSaveText, normalizeState } from './lib/saveFile'
import { KEYS, dropLegacyKeys } from './lib/legacyKeys'
import { dueToday, findGoal, matchGoal, nightsBetween, ongoingProgress, weekKeyOf } from './lib/goals'
import {
  SECTOR_ORDER,
  LEVELS_PER_SECTOR,
  UPGRADES,
  THREAT,
  RECUR,
  xpForLevel,
  FOCUS_BOUNTY_XP,
  FOCUS_BOUNTY_COINS,
  FOCUS_BREAK_XP_PENALTY,
  FOCUS_BREAK_COIN_PENALTY,
  FOCUS_DEFAULT_MS,
  ROGUE_ORDER,
  RECOVERY_SLEEP_THRESHOLD,
  RECOVERY_SORENESS_THRESHOLD,
  PREP_DEFAULT_MS,
  ENTROPY_XP,
  ENTROPY_COINS,
  PREP_PENALTY_MULT,
  levelToTier,
  SECTOR_TOKENS,
  THREAT_TOKENS,
  SCHEDULE_TOKENS,
  RECUR_TOKENS,
  WAGER_STREAK,
  KEEPER_CALL,
  MUTATION_AGE_MS,
  MUTATION_IDS,
  MUTATIONS,
  BOSSES,
  BOSS_DAMAGE,
  BOSS_BUFF_STEP,
  DAWN_REVIVE_COST,
  RESEARCH_PROJECTS,
  RESEARCH_HOURS,
  INTERROGATION_PENALTY_RELIEF,
  NIGHT_ENDS_HOUR,
  INTAKE_GRACE_MS,
  SIGNAL_THREATS,
  SIGNAL_MISS_MULT,
  WAGER,
  MUTATION_BOSS_HP,
  ENTROPY_TOLL_XP,
  ALERT_CAP_PER_NIGHT,
  HANDOFF_DEFAULT_NIGHTS,
  GOAL_CAP,
  STAGES,
  EMBLEMS,
  ACCENTS,
  IDENTITY_NAME_MIN,
  IDENTITY_NAME_MAX,
  GOAL_DONE_XP,
  GOAL_DONE_COINS,
  GOAL_DONE_MIN_NIGHTS,
  GOAL_DONE_MIN_TASK_MILESTONES,
  GOAL_LINK_XP_MULT,
  MILESTONE_BONUS_XP,
  WEEK_MET_BONUS_XP,
  normalizeTab,
  PROMISE_BROKEN_XP,
  PROVE_IT_ODDS,
  PROMISE_GRACE_MS,
} from './constants'
import { pickCheckin, judgePromises, fillLine } from './lib/coach'
import { COACH } from './coachLines'

/* ═══════════════════════════════════════════════════════════════════
   TIME — local dates and the night boundary.
   Every date key is LOCAL (Dhaka, not UTC), and a "night" runs until
   nightEndsHour the next morning, so a 1 a.m. patrol still belongs to the
   night it started in. Never use toISOString() for a date key.
   ═══════════════════════════════════════════════════════════════════ */
let nightEndsHour = NIGHT_ENDS_HOUR
const pad2 = (n) => String(n).padStart(2, '0')
export const getNightEndsHour = () => nightEndsHour
export const localDateKey = (d = new Date()) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
// The moment shifted back by the night boundary: 01:30 Tue → Mon's night.
export const nightDate = (d = new Date()) => {
  const x = new Date(d.getTime())
  x.setHours(x.getHours() - nightEndsHour)
  return x
}
export const todayKey = () => localDateKey(nightDate())
export const nightWeekday = () => nightDate().getDay()
export const keyToDate = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const shiftKey = (key, days) => {
  const d = keyToDate(key)
  d.setDate(d.getDate() + days)
  return localDateKey(d)
}

// ISO-ish week key so the boss rotates every Monday (at the night boundary).
function weekKey(date = keyToDate(todayKey())) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const wk = Math.ceil(((d - yearStart) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(wk).padStart(2, '0')}`
}
const freshBoss = (prevId) => {
  const pool = BOSSES.filter((b) => b.id !== prevId)
  const b = pool[Math.floor(Math.random() * pool.length)] || BOSSES[0]
  return { id: b.id, name: b.name, color: b.color, tag: b.tag, maxHp: b.maxHp, hp: b.maxHp, weekKey: weekKey(), defeated: false }
}

/* ═══════════════════════════════════════════════════════════════════
   OMNIBAR PARSER — turns raw intel into a structured directive.
   The Keeper: parsing natural-language field orders into tactical metadata.
   e.g. "spar with the Weight #body !critical tomorrow daily" →
        { title:'spar with the Weight', sector:'body', threat:'CRITICAL',
          schedule:1, recur:'DAILY' }
   ═══════════════════════════════════════════════════════════════════ */
export function parseIntel(raw, goals = []) {
  const out = { sector: null, threat: null, schedule: null, recur: null, days: [], prep: false, goalId: null }
  let text = ` ${raw} `

  // @goal — first token that matches an active goal; unknown @words stay in the title
  text = text.replace(/(^|\s)@(\w+)/g, (m, pre, w) => {
    if (out.goalId) return m
    const g = matchGoal(w, goals)
    if (g) { out.goalId = g.id; return pre + ' ' }
    return m
  })

  // #sector
  text = text.replace(/#(\w+)/g, (m, w) => {
    const k = SECTOR_TOKENS[w.toLowerCase()]
    if (k) { out.sector = k; return ' ' }
    return m
  })
  // !threat  and  !prep
  text = text.replace(/!(\w+)/g, (m, w) => {
    const lw = w.toLowerCase()
    if (lw === 'prep') { out.prep = true; return ' ' }
    const t = THREAT_TOKENS[lw]
    if (t) { out.threat = t; return ' ' }
    return m
  })
  // "every …" — every day / every week / every weekday / every mon wed fri
  const DAY_WORDS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 }
  text = text.replace(/\bevery\s+((?:(?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|sday|urday|rsday)?|weekdays?|weekends?|week|day)(?:[\s,]+(?:and\s+)?(?:(?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|sday|urday|rsday)?))*)/i, (m, list) => {
    const words = list.toLowerCase().split(/[\s,]+/).filter((w) => w && w !== 'and')
    if (words[0] === 'day') out.recur = RECUR.DAILY
    else if (words[0] === 'week') out.recur = RECUR.WEEKLY
    else if (words[0].startsWith('weekday')) { out.recur = RECUR.CUSTOM; out.days = [1, 2, 3, 4, 5] }
    else if (words[0].startsWith('weekend')) { out.recur = RECUR.CUSTOM; out.days = [0, 6] }
    else {
      const days = Array.from(new Set(words.map((w) => DAY_WORDS[w]).filter((d) => d !== undefined))).sort()
      if (days.length === 0) return m
      out.recur = RECUR.CUSTOM
      out.days = days
    }
    return ' '
  })
  // bare schedule / recurrence keywords
  Object.keys(SCHEDULE_TOKENS).forEach((kw) => {
    const re = new RegExp(`\\b${kw}\\b`, 'i')
    if (re.test(text)) { out.schedule = SCHEDULE_TOKENS[kw]; text = text.replace(re, ' ') }
  })
  Object.keys(RECUR_TOKENS).forEach((kw) => {
    const re = new RegExp(`\\b${kw}\\b`, 'i')
    if (!out.recur && re.test(text)) { out.recur = RECUR_TOKENS[kw]; text = text.replace(re, ' ') }
  })

  out.title = text.replace(/\s+/g, ' ').trim()
  return out
}

export const STORAGE_KEY = KEYS.save
export const PREIMPORT_KEY = KEYS.preimport
const uid = () => Math.random().toString(36).slice(2, 10)
let wizardNonce = 0 // bumps on every openWizard so the wizard form remounts fresh
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

const freshSectors = () =>
  SECTOR_ORDER.reduce((acc, k) => {
    acc[k] = { xp: 0, lvl: 0 }
    return acc
  }, {})

// ─── reward / penalty math ───────────────────────────────────────────
const NOT_FOUND = { ok: false, reason: 'not_found' }
// Add a failure's XP to today's record (the reckoning asks about it and refunds half).
export function addFailXp(rec, today, bySector, count) {
  const same = rec && rec.date === today
  const merged = { ...(same ? rec.bySector : {}) }
  Object.entries(bySector).forEach(([k, xp]) => { merged[k] = (merged[k] || 0) + xp })
  return { date: today, bySector: merged, count: (same ? rec.count || 0 : 0) + count, ...(same && rec.refunded ? { refunded: true } : {}) }
}
const voidPromisesFor = (coach, taskId) =>
  coach ? { ...coach, promises: coach.promises.map((p) => (p.taskId === taskId && p.status === 'open' ? { ...p, status: 'void' } : p)) } : coach

const newMilestone = (m) => ({ id: uid(), done: false, doneDate: null, paid: false, viaTask: false, ...m })
export const activeGoals = (st) => (st.goals || []).filter((g) => g.status === 'active')

// The one-time "who are you training to become?" step.
export const shouldOnboard = (st) => !st.identity?.onboarded

// Codename stage for a total mastery; the final stage is the user's own name.
export function selectStage(st, total) {
  let cur = STAGES[0]
  for (const s of STAGES) if (total >= s.at) cur = s
  if (cur === STAGES[STAGES.length - 1]) return { ...cur, codename: (st.identity?.name || cur.codename).toUpperCase() }
  return cur
}
const patchGoal = (id, fn) =>
  useStore.setState((st) => ({ goals: st.goals.map((g) => (g.id === id ? { ...g, ...fn(g) } : g)) }))
function applyXp(sectors, sectorKey, deltaXp) {
  const s = { ...sectors[sectorKey] }
  s.xp += deltaXp
  const unlocked = []
  // level up while affordable and rungs remain
  while (s.lvl < LEVELS_PER_SECTOR && s.xp >= xpForLevel(s.lvl)) {
    s.xp -= xpForLevel(s.lvl)
    s.lvl += 1
    unlocked.push(UPGRADES[sectorKey][s.lvl - 1])
  }
  // bleed levels back down on heavy penalty — progress can be LOST
  while (s.lvl > 0 && s.xp < 0) {
    s.lvl -= 1
    s.xp += xpForLevel(s.lvl)
  }
  if (s.xp < 0) s.xp = 0
  return { sector: { ...sectors, [sectorKey]: s }, unlocked }
}

/* ═══════════════════════════════════════════════════════════════════
   RULES OF ENGAGEMENT — pure checks shared by the store and the UI.
   ═══════════════════════════════════════════════════════════════════ */
const isScheduled = (st, id) => Object.values(st.schedule || {}).includes(id)
const graceStart = (t) => t.committedAt || t.createdAt || 0

// Why this case can't carry the Beacon tonight, or null if it can.
export function signalBlock(st, t) {
  if (!t || t.done) return 'That case is already closed.'
  if (t.status === 'backlog') return 'Backlog intel cannot carry the Signal. Put it on patrol first.'
  if (t.locked) return 'A locked case needs an alibi, not a Signal.'
  if (t.assignedTo) return 'The Beacon is yours. Recall the case from the family first.'
  if (!SIGNAL_THREATS.includes(t.threat)) return 'The Beacon is only lit for High or the Ward-level cases.'
  if (st.lastSignalDate === todayKey()) return 'The Beacon is already lit tonight. Ashmoor gets one.'
  return null
}

// Threat is set at intake: editable for 10 minutes after a case is committed,
// never once it is scheduled or carries the Signal. Backlog intel stays open.
export function threatLocked(st, t, now = Date.now()) {
  if (!t) return true
  if (t.threatLocked) return true
  if (st.signal?.taskId === t.id) return true
  if (isScheduled(st, t.id)) return true
  if (t.status === 'backlog') return false
  return now - graceStart(t) >= INTAKE_GRACE_MS
}

// What abandoning this case would cost right now. Free inside the grace
// window, for backlog intel, and for routines not due tonight; otherwise it
// is a failure like any other (×10 Entropy if Prep Time was invoked).
export function abandonCost(st, t, now = Date.now()) {
  if (!t) return null
  if (t.done) return { free: true, reason: 'closed', xp: 0, coins: 0 }
  if (t.status === 'backlog') return { free: true, reason: 'backlog', xp: 0, coins: 0 }
  if (!t.prepInvoked && now - graceStart(t) < INTAKE_GRACE_MS)
    return { free: true, reason: 'grace', xp: 0, coins: 0 }
  if (t.recur !== RECUR.NONE && (!dueToday(t.recur, t.days, nightWeekday()) || t.lastDoneDate === todayKey()))
    return { free: true, reason: 'resting', xp: 0, coins: 0 }
  const isSignal = st.signal?.taskId === t.id
  if (t.prepInvoked)
    return { free: false, reason: 'prep', xp: ENTROPY_XP * PREP_PENALTY_MULT, coins: ENTROPY_COINS * PREP_PENALTY_MULT, isSignal }
  const base = THREAT[t.threat].penalty
  return { free: false, reason: isSignal ? 'signal' : 'abandon', xp: base * (isSignal ? 1 + SIGNAL_MISS_MULT : 1), coins: 0, isSignal }
}

/* ═══════════════════════════════════════════════════════════════════
   PERSISTED DATA — the single list of what a save contains. Used by the
   store's initial state, the hard reset, export and the import validator.
   ═══════════════════════════════════════════════════════════════════ */
// The values his lines are filled with: the task, hours idle, the promise.
export function checkinVars(st, checkin, now = Date.now()) {
  const t = (st.tasks || []).find((x) => x.id === checkin?.taskId)
  const lastDone = (st.closedTasks || []).reduce((m, x) => (x.done && !x.failed && x.closedAt > m ? x.closedAt : m), 0)
  const morning = new Date(now)
  morning.setHours(8, 0, 0, 0)
  const hours = Math.max(1, Math.floor((now - Math.max(lastDone, morning.getTime())) / 3_600_000))
  return { task: t?.title, hours, promise: checkin?.fury?.title || t?.title }
}

export const freshCoach = () => ({
  day: null, count: 0, lastAt: 0, silencedDay: null, missDay: null, returnShown: null, promises: [], fury: null,
})
const PROMISE_CAP = 30

export const initialData = () => ({
  // identity / time
  firstNight: todayKey(),
  lastSeen: todayKey(),
  version: 6,
  nightEndsHour: NIGHT_ENDS_HOUR,
  // progression
  sectors: freshSectors(),
  coins: 0, // Marks (MK)
  streak: 0,
  failedCount: 0,
  upgradesEarned: 0,
  // content
  tasks: [], // active
  closedTasks: [], // archive
  signal: null, // {taskId, date} — The Beacon (3x)
  lastSignalDate: null, // the night the Signal was last lit (one per night)
  signalMisses: [], // [{date, title}] unanswered Signals (the Ledger)
  selectedSector: 'body',
  // history — completionLog: [{ date:'YYYY-MM-DD', points, count, critical }]
  completionLog: [],
  // the Keeper / notifications
  notifyPermission: 'default',
  lastFearToxin: 0,
  // Mask Toggle
  mode: 'mask', // 'day' | 'mask'
  // Deep Watch — {active, taskId, endsAt, duration}
  focus: null,
  // the Ward
  rogueStats: { fog: 0, frost: 0, lure: 0, weight: 0 },
  // The Armory
  gadgets: [],
  // V5 the Keeper Integration
  wiretap: [], // raw intel backlog {id, text, at}
  wager: null, // {state:'offered'|'accepted', offeredOn, date, sector} — The Wager
  // Watch Grid
  schedule: {}, // slotKey "wd:mins" → taskId (repeats weekly)
  notifiedSlots: {}, // "YYYY-MM-DD:wd:mins" → true (chrono de-dupe, reset nightly)
  // V7 Ashmoor Paradigm
  activeTab: 'today',
  lastLoginDate: null,
  boss: null,
  bossBuffs: 0,
  bossScars: [],
  // V8 Detective Board Update
  goals: [],
  realismShown: null,
  journal: [],
  graveyard: [],
  focusStrict: true,
  research: [],
  unlockedResearch: [],
  muted: false,
  lastInterrogation: null,
  lastFailXp: null, // {date, bySector:{sector:xp}, refunded?} — what the reckoning can refund
  // V9
  slotResolutions: {},
  alertLog: { date: null, count: 0, dropped: 0 }, // unsolicited alerts shown tonight
  // FOUNDATION (full UI lands in a later stage)
  contingencies: [],
  biometrics: { date: null, sleep: null, soreness: null, recovery: false },
  dawn: { scars: [] },
  // the alter ego the user is training to become (rebrand)
  identity: { name: 'The Vigilant', emblem: 'lantern', accent: '#D73423', onboarded: false },
  // the Coach (Voss): check-in bookkeeping and promises made to him
  coach: freshCoach(),
})
export const PERSISTED_KEYS = Object.keys(initialData())
export const persistedSlice = (st) =>
  PERSISTED_KEYS.reduce((acc, k) => {
    if (st[k] !== undefined) acc[k] = st[k]
    return acc
  }, {})

export const useStore = create(
  persist(
    (set, get) => ({
      // ── everything a save holds (see initialData above) ──
      ...initialData(),

      // ── transient UI state (never persisted — see partialize) ──
      toasts: [], // {id, label, text, tone}
      commandOpen: false, // Archive Command Console (Cmd+K)
      wizard: null, // goal setup wizard: null | { goalId: string | null }
      contextTaskId: null, // right contextual panel target
      beltActive: null, // active Utility Belt gadget (e.g. 'star')
      hoveredTaskId: null, // task under the cursor, for the 'T' hotkey
      coachCheckin: null, // Voss's open check-in: {trigger, taskId, promiseId?, fury, at, proveIt?}

      /* ───────────────────────── THE COACH ───────────────────────── */
      // Mark promises broken/kept, charge each broken one once, and remember
      // the latest broken one so his next check-in opens in fury.
      settlePromises: ({ broken = [], kept = [] }) => {
        if (!broken.length && !kept.length) return
        const st = get()
        const status = new Map([...kept.map((p) => [p.id, 'kept']), ...broken.map((p) => [p.id, 'broken'])])
        let sectors = st.sectors
        let fury = st.coach.fury
        broken.forEach((p) => {
          const sectorKey = sectors[p.sector] ? p.sector : (st.tasks.find((t) => t.id === p.taskId)?.sector || 'mind')
          sectors = applyXp(sectors, sectorKey, -PROMISE_BROKEN_XP).sector
          fury = { kind: p.kind, title: p.title }
        })
        set({
          sectors,
          ...(broken.length ? { lastFearToxin: Date.now() } : {}),
          coach: {
            ...st.coach,
            fury,
            promises: st.coach.promises.map((p) => (status.has(p.id) && p.status === 'open' ? { ...p, status: status.get(p.id) } : p)),
          },
        })
      },

      addPromise: (kind, task, dueAt) => {
        const now = Date.now()
        const p = { id: uid(), kind, taskId: task.id, title: task.title, sector: task.sector, madeDay: todayKey(), madeAt: now, dueAt, status: 'open' }
        set((st) => ({ coach: { ...st.coach, promises: [p, ...st.coach.promises].slice(0, PROMISE_CAP) } }))
        return p
      },

      // Every minute (and when the tab comes back): judge promises, then
      // maybe open a check-in.
      coachTick: (now = Date.now()) => {
        const today = todayKey()
        get().settlePromises(judgePromises(get(), now, today))
        const st = get()
        if (st.coachCheckin) return null
        const pick = pickCheckin(st, now, today)
        if (!pick) return null
        const c = st.coach
        const next = { ...c, fury: null }
        if (pick.trigger === 'promise') {
          next.promises = c.promises.map((p) => (p.id === pick.promiseId ? { ...p, checked: true } : p))
        } else {
          next.count = (c.day === today ? c.count : 0) + 1
          next.day = today
          next.lastAt = now
          if (pick.trigger === 'return') next.returnShown = today
        }
        const checkin = { ...pick, fury: c.fury, at: now }
        set({ coach: next, coachCheckin: checkin })
        // a hidden tab gets a system notification; the sheet waits in the app
        if (typeof document !== 'undefined' && document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('VOSS', { body: fillLine(get().coachOpeningLine(checkin), checkinVars(get(), checkin, now)) })
          } catch (e) {
            /* notifications unavailable */
          }
        }
        return checkin
      },

      // The line he opens a check-in with (unfilled; the sheet fills it).
      coachOpeningLine: (checkin) => {
        if (checkin.fury) return pick(COACH.checkin.promiseBroken[checkin.fury.kind] || COACH.checkin.overdue)
        return pick(COACH.checkin[checkin.trigger] || COACH.checkin.overdue)
      },

      closeCheckin: () => set({ coachCheckin: null }),

      // His four answers. Returns { ok, proveIt? }.
      coachAnswer: (kind, payload = {}) => {
        const st = get()
        const ci = st.coachCheckin
        if (!ci) return { ok: false }
        const t = st.tasks.find((x) => x.id === ci.taskId)
        if (!t || t.done) {
          set({ coachCheckin: null })
          return { ok: false }
        }
        if (kind === 'starting') {
          get().startFocus(t.id)
          const f = get().focus
          get().addPromise('starting', t, (f?.endsAt || Date.now()) + PROMISE_GRACE_MS)
          set({ coachCheckin: null })
          return { ok: true }
        }
        if (kind === 'done') {
          get().completeTask(t.id)
          const proveIt = Math.random() < PROVE_IT_ODDS
          set({ coachCheckin: proveIt ? { ...ci, proveIt: true } : null })
          return { ok: true, proveIt }
        }
        if (kind === 'slacking') {
          if (!Number.isFinite(payload.dueAt)) return { ok: false }
          get().addPromise('slacking', t, payload.dueAt)
          set({ coachCheckin: null })
          return { ok: true }
        }
        if (kind === 'moreImportant') {
          const other = payload.taskId ? st.tasks.find((x) => x.id === payload.taskId && !x.done) : null
          if (other) get().addPromise('moreImportant', other, null)
          else if (payload.text && payload.text.trim()) get().addJournal(payload.text, 'coach')
          else return { ok: false }
          set({ coachCheckin: null })
          return { ok: true }
        }
        return { ok: false }
      },

      coachProve: (text) => {
        get().addJournal(text, 'coach')
        set({ coachCheckin: null })
      },

      // "I'm not okay today" — silence until tomorrow, no penalty.
      coachSilence: () => set((st) => ({ coach: { ...st.coach, silencedDay: todayKey() }, coachCheckin: null })),

      /* ───────────────────────── TASKS ───────────────────────── */
      addTask: ({
        title, sector, threat, recur = RECUR.NONE, days = [], signal = false,
        status = 'patrol', prep = false, schedule = null, lockThreat = false,
        goalId = null, milestoneId = null,
      }) => {
        // WEEKLY anchors to tonight's weekday unless explicit days supplied.
        const resolvedDays =
          recur === RECUR.WEEKLY && (!days || days.length === 0)
            ? [nightWeekday()]
            : days
        // schedule = night offset (0 tonight, 1 tomorrow …) → a scheduledFor key
        const scheduledFor = schedule != null ? shiftKey(todayKey(), schedule) : null
        const now = Date.now()
        const t = {
          id: uid(),
          title: title.trim(),
          sector,
          // never store a threat the app cannot rank (it would crash every sort)
          threat: THREAT[threat] ? threat : 'MEDIUM',
          recur,
          days: resolvedDays,
          status,
          scheduledFor,
          createdAt: now,
          committedAt: status === 'backlog' ? null : now, // the intake grace clock
          createdDate: todayKey(),
          done: false,
          ...(goalId ? { goalId, milestoneId } : {}),
          ...(lockThreat ? { threatLocked: true } : {}),
        }
        set((st) => ({ tasks: [t, ...st.tasks] }))
        if (signal) get().setSignal(t.id)
        if (prep) get().requirePrep(t.id)
        if (threat === 'CRITICAL') get().pushToast('VOSS', pick(COACH.toast.critical), 'blood')
        return t.id
      },

      // Edit a case. The threat is set at intake: after the 10-minute grace
      // window (or once scheduled / signalled) it can no longer be changed.
      updateTask: (id, patch) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === id)
        if (!t) return false
        const next = { ...patch }
        let refused = false
        const isLocked = threatLocked(st, t)
        if (next.threat && next.threat !== t.threat && isLocked) {
          delete next.threat
          refused = true
          get().pushToast('VOSS', 'Priority was set when you wrote it. No renegotiating.', 'blood')
        }
        // turning a one-off into a routine (or back) after intake would dodge
        // the overdue lock — refused; changing a routine's days is fine
        const wasRoutine = t.recur !== RECUR.NONE
        const willBeRoutine = (next.recur ?? t.recur) !== RECUR.NONE
        if (isLocked && wasRoutine !== willBeRoutine) {
          delete next.recur
          delete next.days
          refused = true
          get().pushToast('VOSS', 'A one-off stays a one-off. No dodging it with a routine.', 'blood')
        }
        set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, ...next } : x)) }))
        return !refused
      },

      // ABANDON — striking a case is free only inside the intake grace window
      // (or for backlog intel / resting routines). Otherwise it is a failure:
      // the threat's penalty (×3 if it carried the Signal, Entropy ×10 if
      // Prep Time was invoked), the streak breaks, and the case goes to the
      // the Ward to be named. Returns the cost that was applied.
      deleteTask: (id) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === id)
        if (!t) return null
        const cost = abandonCost(st, t)
        const schedule = { ...st.schedule }
        Object.keys(schedule).forEach((k) => { if (schedule[k] === id) delete schedule[k] })
        const signal = st.signal?.taskId === id ? null : st.signal
        const tasks = st.tasks.filter((x) => x.id !== id)

        const coach = voidPromisesFor(st.coach, id)

        if (cost.free) {
          set({ tasks, schedule, signal, coach })
          if (cost.reason === 'grace') get().pushToast('VOSS', 'Deleted. Free, this time.', 'gold')
          return cost
        }

        const { sector } = applyXp(st.sectors, t.sector, -cost.xp)
        set({
          tasks,
          schedule,
          signal,
          sectors: sector,
          coach,
          lastFailXp: addFailXp(st.lastFailXp, todayKey(), { [t.sector]: cost.xp }, 1),
          coins: Math.max(0, st.coins - cost.coins),
          streak: 0,
          failedCount: st.failedCount + 1,
          lastFearToxin: Date.now(),
          closedTasks: [
            { ...t, id: uid(), srcId: t.id, failed: true, abandoned: true, rogue: null, closedAt: Date.now(), closedDate: todayKey() },
            ...st.closedTasks,
          ].slice(0, 400),
          signalMisses: cost.isSignal
            ? [{ date: todayKey(), title: t.title, abandoned: true }, ...st.signalMisses].slice(0, 60)
            : st.signalMisses,
        })
        if (cost.reason === 'prep')
          get().pushToast('VOSS', 'You asked for prep time and ran anyway. Ten times the cost.', 'chaos')
        else if (cost.reason === 'signal')
          get().pushToast('VOSS', `You lit the Signal and walked away. Ashmoor saw it. −${cost.xp} XP.`, 'blood')
        else
          get().pushToast('VOSS', `You walked away from it. −${cost.xp} XP.`, 'blood')
        return cost
      },

      // PREP TIME — lock a task behind a countdown; raise the stakes.
      requirePrep: (id, ms = PREP_DEFAULT_MS) => {
        set((st) => ({
          tasks: st.tasks.map((t) =>
            t.id === id ? { ...t, prepInvoked: true, prepUntil: Date.now() + ms } : t
          ),
        }))
        get().pushToast('VOSS', 'Prep time logged. Now you have no excuse.', 'gold')
      },

      // PUBLIC-FACE ALIBI — the only way to clear a locked, critically
      // overdue task. Archives it as a tagged failure for the Ward.
      clearWithAlibi: (id) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === id)
        if (!t) return
        set({
          tasks: st.tasks.filter((x) => x.id !== id),
          closedTasks: [
            { ...t, id: uid(), srcId: t.id, failed: true, rogue: null, alibiUsed: true, closedAt: Date.now(), closedDate: todayKey() },
            ...st.closedTasks,
          ].slice(0, 400),
          signal: st.signal?.taskId === id ? null : st.signal,
        })
        get().pushToast('VOSS', 'The Estate issues no further comment. The case is buried.', 'gold')
      },

      // THE BEACON — one per night, High or the Ward only, locked once lit.
      setSignal: (taskId) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === taskId)
        const block = signalBlock(st, t)
        if (block) {
          get().pushToast('VOSS', block, 'blood')
          return false
        }
        set({ signal: { taskId, date: todayKey() }, lastSignalDate: todayKey() })
        get().pushToast('VOSS', pick(COACH.toast.generic), 'gold')
        return true
      },

      // Complete a task → award XP+coins, log history, roll Entropy chaos.
      completeTask: (id) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === id)
        if (!t || t.done) return
        const meta = THREAT[t.threat]
        const isSignal = st.signal?.taskId === id && st.signal.date === todayKey()
        const mult = isSignal ? 3 : 1

        // permanent boss-defeat buff folds into every XP award
        const xpMult = 1 + st.bossBuffs * BOSS_BUFF_STEP
        // A completion is never taxed (law 2: punish inaction, never action).
        // Linked to an ACTIVE goal, and worth the link (Medium+ or a routine) → +25%.
        const goal = t.goalId ? findGoal(st.goals, t.goalId) : null
        const linked = !!goal && goal.status === 'active'
        const worthLink = ['MEDIUM', 'HIGH', 'CRITICAL'].includes(t.threat) || t.recur !== RECUR.NONE
        const linkMult = linked && worthLink ? GOAL_LINK_XP_MULT : 1
        const gainedXp = Math.round(meta.xp * mult * xpMult * linkMult)
        const gainedCoins = meta.coins * mult

        const { sector, unlocked: baseUnlocked } = applyXp(st.sectors, t.sector, gainedXp)
        let sectorsNext = sector
        const unlocked = [...baseUnlocked]

        const closedCopy = { ...t, id: uid(), srcId: t.id, done: true, closedAt: Date.now(), closedDate: todayKey(), wasSignal: isSignal }
        const nextClosed = [closedCopy, ...st.closedTasks].slice(0, 400)

        // Goal rewards: a milestone ticked by this task, and the weekly-target bonus.
        let goalBonusXp = 0
        let goalsNext = st.goals
        const payBonus = (sectorKey, xp) => {
          const r = applyXp(sectorsNext, sectorKey, xp)
          sectorsNext = r.sector
          unlocked.push(...r.unlocked)
          goalBonusXp += xp
        }
        if (goal) {
          let g = goal
          const m = t.milestoneId ? g.milestones.find((x) => x.id === t.milestoneId) : null
          if (m) {
            const pay = g.status === 'active' && !m.paid && g.milestoneBonusNight !== todayKey()
            g = {
              ...g,
              ...(pay ? { milestoneBonusNight: todayKey() } : {}),
              milestones: g.milestones.map((x) =>
                x.id === m.id ? { ...x, done: true, doneDate: todayKey(), viaTask: true, paid: x.paid || pay } : x),
            }
            if (pay) payBonus(g.sector, MILESTONE_BONUS_XP)
          }
          if (g.status === 'active' && g.kind === 'ongoing' && g.perWeek) {
            const wk = weekKeyOf(todayKey())
            if (ongoingProgress(g, nextClosed, todayKey()).thisWeek >= g.perWeek && !(g.weeksPaid || []).includes(wk)) {
              g = { ...g, weeksPaid: [...(g.weeksPaid || []), wk] }
              payBonus(g.sector, WEEK_MET_BONUS_XP)
            }
          }
          if (g !== goal) goalsNext = st.goals.map((x) => (x.id === g.id ? g : x))
        }
        const dayPoints = gainedXp + goalBonusXp

        const log = [...st.completionLog]
        const dayIdx = log.findIndex((d) => d.date === todayKey())
        const isCriticalWin = t.threat === 'CRITICAL' ? 1 : 0
        if (dayIdx >= 0) {
          const day = log[dayIdx]
          log[dayIdx] = { ...day, points: day.points + dayPoints, count: (day.count || 0) + 1, critical: (day.critical || 0) + isCriticalWin }
        } else {
          log.push({ date: todayKey(), points: dayPoints, count: 1, critical: isCriticalWin })
        }

        const isRoute = t.recur !== RECUR.NONE
        set({
          sectors: sectorsNext,
          goals: goalsNext,
          coins: st.coins + gainedCoins,
          completionLog: log,
          upgradesEarned: st.upgradesEarned + unlocked.length,
          // Patrol routes stay resident (re-armed at midnight); one-off tasks archive out.
          tasks: isRoute
            ? st.tasks.map((x) => (x.id === id ? { ...x, done: true, lastDoneDate: todayKey() } : x))
            : st.tasks.filter((x) => x.id !== id),
          closedTasks: nextClosed,
          signal: st.signal?.taskId === id ? null : st.signal,
        })

        get().bumpStreak()
        get().dealBossDamage(meta.rank) // every closed case wounds the weekly Rogue
        unlocked.forEach((u) => get().pushToast('UPGRADE ACQUIRED', u, 'gold', { priority: 1 }))
        get().pushToast('VOSS', pick(COACH.toast.done), 'gold', { priority: 3 })

        // A completed patrol route re-arms at the next midnight rollover,
        // so nothing to respawn here — see rolloverCheck().
        return { gainedXp, gainedCoins, unlocked, isSignal, goalBonusXp }
      },

      // Punitive sweep — drain XP for tasks failed (called at rollover).
      failTask: (id) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === id)
        if (!t) return
        const meta = THREAT[t.threat]
        const { sector } = applyXp(st.sectors, t.sector, -meta.penalty)
        set({
          sectors: sector,
          failedCount: st.failedCount + 1,
          streak: 0,
          tasks: st.tasks.filter((x) => x.id !== id),
          closedTasks: [
            { ...t, id: uid(), srcId: t.id, failed: true, rogue: null, closedAt: Date.now(), closedDate: todayKey() },
            ...st.closedTasks,
          ].slice(0, 400),
          signal: st.signal?.taskId === id ? null : st.signal,
          lastFearToxin: Date.now(),
        })
        get().pushToast('VOSS', pick(COACH.toast.fail), 'blood')
      },

      /* ─────────────────── PATROL ROUTES / ROLLOVER ─────────────── */
      // Called on mount and every minute. Detects a new calendar day,
      // fails un-actioned non-recurring tasks from prior days, and
      // regenerates due patrol routes.
      rolloverCheck: () => {
        const today = todayKey()
        // Only ever roll FORWARD (a changed night boundary must not replay a night).
        if (get().lastSeen && get().lastSeen >= today) return
        // Promises to the Coach for the night that ended are judged first.
        get().settlePromises(judgePromises(get(), Date.now(), today, { nightEnded: true }))
        const st = get()

        const lastNight = shiftKey(today, -1)
        const lastNightWd = keyToDate(lastNight).getDay()
        const tonightWd = keyToDate(today).getDay()
        let workingSectors = get().sectors
        const survivors = []
        const newlyFailed = [] // archived for the Ward tagging
        let failed = 0
        const failXp = {} // sector → XP lost tonight (the reckoning refunds half)
        const drain = (sectorKey, xp) => {
          workingSectors = applyXp(workingSectors, sectorKey, -xp).sector
          failXp[sectorKey] = (failXp[sectorKey] || 0) + xp
        }

        st.tasks.forEach((t) => {
          if (t.recur !== RECUR.NONE) {
            // Re-arm if due tonight; otherwise rest until its next scheduled night.
            const armed = dueToday(t.recur, t.days, tonightWd)
            // Soft miss: it was due LAST night and wasn't closed then (half
            // penalty, High/the Ward only — dailies shouldn't be ruinous). Rest
            // nights never penalize.
            const wasDue = dueToday(t.recur, t.days, lastNightWd)
            const missed = wasDue && t.lastDoneDate !== lastNight && t.skippedOn !== lastNight && (t.createdDate || '') <= lastNight
            if (missed && THREAT[t.threat].rank >= 2) {
              drain(t.sector, Math.round(THREAT[t.threat].penalty * 0.5))
              failed += 1
              newlyFailed.push({
                ...t, id: uid(), srcId: t.id, failed: true, rogue: null,
                closedAt: Date.now(), closedDate: today,
              })
            }
            survivors.push({ ...t, done: armed ? false : t.done, armed })
          } else if (t.assignedTo && t.followUpOn && t.followUpOn >= today && !t.done) {
            survivors.push(t) // handed off — exempt from the lock until its follow-up night
          } else if (t.status !== 'backlog' && !t.done && (t.scheduledFor || t.createdDate) < today && !t.penalized && !t.locked) {
            // one-off, on-patrol & overdue → penalised ONCE, and it stays open
            // (overdue) so it can still be finished. ×10 if prep was invoked.
            // Backlog and future-scheduled tasks are exempt.
            const mult = t.prepInvoked ? PREP_PENALTY_MULT : 1
            drain(t.sector, THREAT[t.threat].penalty * mult)
            failed += 1
            survivors.push({ ...t, penalized: true })
          } else if (!t.done) {
            survivors.push(t) // healthy, backlog, scheduled-ahead, or already penalised
          }
        })

        // The Beacon, the Entropy toll and the Wager are retired: a lit signal
        // or pending wager is dropped with no penalty. Slots pointing at tasks
        // that no longer exist are still swept.
        const knownIds = new Set(st.tasks.map((t) => t.id))
        const schedule = Object.fromEntries(Object.entries(st.schedule).filter(([, id]) => knownIds.has(id)))

        set({
          tasks: survivors,
          sectors: workingSectors,
          schedule,
          closedTasks: [...newlyFailed, ...st.closedTasks].slice(0, 400),
          lastSeen: today,
          failedCount: st.failedCount + failed,
          streak: failed > 0 ? 0 : st.streak,
          lastFearToxin: failed > 0 ? Date.now() : st.lastFearToxin,
          lastFailXp: failed > 0 ? addFailXp(st.lastFailXp, today, failXp, failed) : st.lastFailXp,
          wager: null,
          signal: null,
          notifiedSlots: {}, // fresh chrono log each new night
          slotResolutions: {}, // routine ticks/crosses reset at the night boundary
          ...(failed > 0 && st.coach ? { coach: { ...st.coach, missDay: today } } : {}),
        })

        // unsolicited → it goes through the nightly alert cap
        if (failed > 0) get().pushToast('VOSS', pick(COACH.toast.fail), 'blood', { alert: true, priority: 2 })
      },

      // streak = consecutive calendar days (ending today) with >=1 completion
      bumpStreak: () => {
        const dates = new Set(get().completionLog.filter((d) => d.count > 0).map((d) => d.date))
        let streak = 0
        let key = todayKey() // require tonight to count
        while (dates.has(key)) {
          streak += 1
          key = shiftKey(key, -1)
        }
        set({ streak })
      },

      /* ───────────────────────── COINS ─────────────────────────── */
      spendCoins: (n) => {
        const st = get()
        if (st.coins < n) return false
        set({ coins: st.coins - n })
        return true
      },

      /* ──────────── KEEPER COMMS — the single alert queue ────────────
         Everything the OS says goes through here. The toaster shows one
         message at a time (the head of the queue); the rest wait in
         priority order and the queue never holds more than 4.
           opts.alert    — unsolicited (you didn't just cause it). Capped at
                           ALERT_CAP_PER_NIGHT per night; extras are dropped.
                           The Beacon (priority 0) always gets through.
           opts.priority — 0 Signal · 1 patrol start / rank · 2 warnings · 3 chatter
           opts.notify   — also raise a system notification (patrol start and
                           the Beacon only)
         ──────────────────────────────────────────────────────────────── */
      pushToast: (label, text, tone = 'gold', opts = {}) => {
        const { alert = false, priority = 2, notify = false } = opts
        const st = get()
        if (st.toasts.some((t) => t.label === label && t.text === text)) return null
        if (alert) {
          const night = todayKey()
          const log = st.alertLog?.date === night ? st.alertLog : { date: night, count: 0, dropped: 0 }
          if (log.count >= ALERT_CAP_PER_NIGHT && priority > 0) {
            set({ alertLog: { ...log, dropped: log.dropped + 1 } })
            return null
          }
          set({ alertLog: { ...log, count: log.count + 1 } })
        }
        const id = uid()
        const toast = { id, label, text, tone, priority, at: Date.now() }
        set((s2) => {
          const [head, ...tail] = s2.toasts
          if (!head) return { toasts: [toast] }
          // the head is on screen — never yank it; sort only what waits
          const waiting = [...tail, toast].sort((a, b) => a.priority - b.priority || a.at - b.at)
          // over 3 waiting: drop the least important, and among those the
          // OLDEST — the newest message is the one about what you just did
          while (waiting.length > 3) {
            let drop = 0
            waiting.forEach((t, i) => {
              const d = waiting[drop]
              if (t.priority > d.priority || (t.priority === d.priority && t.at < d.at)) drop = i
            })
            waiting.splice(drop, 1)
          }
          return { toasts: [head, ...waiting] }
        })
        if (notify && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(label, { body: text, silent: false })
          } catch (e) {
            /* notifications unavailable */
          }
        }
        return id
      },
      dismissToast: (id) =>
        set((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) })),

      requestNotify: async () => {
        if (typeof Notification === 'undefined') return 'unsupported'
        try {
          const p = await Notification.requestPermission()
          set({ notifyPermission: p })
          if (p === 'granted')
            get().pushToast('VOSS', pick(COACH.toast.notify), 'gold')
          return p
        } catch (e) {
          return 'denied'
        }
      },

      /* ───────────────────── SELECTION ─────────────────────────── */
      selectSector: (key) => set({ selectedSector: key }),

      /* ════════════════════ THE ARMORY ═══════════════════════════ */
      // Buy a gadget with Marks. Returns 'ok' | 'owned' | 'poor'.
      buyGadget: (gadget) => {
        const st = get()
        if (st.gadgets.includes(gadget.id)) return 'owned'
        if (st.coins < gadget.cost) {
          get().pushToast('VOSS', `${gadget.cost} MK required for the ${gadget.name}. Funds short.`, 'blood')
          return 'poor'
        }
        set({ coins: st.coins - gadget.cost, gadgets: [...st.gadgets, gadget.id] })
        get().pushToast('VOSS', `${gadget.name} deployed to the utility belt. ${gadget.perk}`, 'gold')
        return 'ok'
      },

      /* ════════════ WATCH DISPATCH (weekly schedule) ══════════════ */
      assignSlot: (wd, mins, taskId) =>
        set((st) => ({ schedule: { ...st.schedule, [`${wd}:${mins}`]: taskId } })),
      clearSlot: (wd, mins) =>
        set((st) => {
          const next = { ...st.schedule }
          delete next[`${wd}:${mins}`]
          return { schedule: next }
        }),
      // Chrono-Notifications — fire a Keeper's Call the minute a slot opens.
      checkChrono: () => {
        const st = get()
        const now = new Date()
        const wd = now.getDay()
        const mins = now.getHours() * 60 + now.getMinutes()
        const dateKey = todayKey()
        Object.entries(st.schedule).forEach(([key, taskId]) => {
          const [kwd, kmins] = key.split(':').map(Number)
          if (kwd !== wd || mins !== kmins) return // only at the exact opening minute
          const nk = `${dateKey}:${key}`
          if (st.notifiedSlots[nk]) return
          const task = st.tasks.find((t) => t.id === taskId)
          set({ notifiedSlots: { ...get().notifiedSlots, [nk]: true } })
          get().pushToast(
            'VOSS',
            `${pick(KEEPER_CALL)} → ${task ? task.title : 'scheduled objective'}`,
            'blood',
            { alert: true, priority: 1, notify: true }
          )
        })
      },

      /* ════════════ V7 · NAVIGATION & CONTEXT PANEL ═════════════ */
      setTab: (tab) => set({ activeTab: normalizeTab(tab) }),
      // "Later": a one-off moves to tomorrow (and may be charged again if missed
      // there); a routine keeps its recurrence and only leaves tonight's list.
      deferTask: (id) => set((st) => ({
        tasks: st.tasks.map((t) => {
          if (t.id !== id) return t
          if (t.recur !== RECUR.NONE) return { ...t, skippedOn: todayKey() }
          return { ...t, scheduledFor: shiftKey(todayKey(), 1), penalized: false }
        }),
      })),
      openContext: (taskId) => set({ contextTaskId: taskId }),
      closeContext: () => set({ contextTaskId: null }),

      /* ════════════ V7 · DAILY KEEPER BRIEFING ══════════════════ */
      needsBriefing: () => get().lastLoginDate !== todayKey(),
      // The briefing is a ritual, not a slot machine: no coins for showing up.
      markBriefed: () => set({ lastLoginDate: todayKey() }),
          /* ════════════ V7 · WEEKLY ROGUE BOSS FIGHT ════════════════ */
      // Ensure a live boss for the current week; rotate + scar on a new week.
      ensureBoss: () => {
        const st = get()
        const wk = weekKey()
        if (!st.boss) return set({ boss: freshBoss(null) })
        if (st.boss.weekKey !== wk) {
          const scars = st.boss.defeated
            ? st.bossScars
            : [...st.bossScars, { id: st.boss.id, name: st.boss.name, week: st.boss.weekKey }]
          if (!st.boss.defeated)
            get().pushToast(st.boss.name.toUpperCase(), 'The week ended. I escaped — and I left a scar on your Ashmoor.', 'blood', { alert: true, priority: 2 })
          set({ boss: freshBoss(st.boss.id), bossScars: scars })
        }
      },
      // Completed tasks chip the boss's health.
      dealBossDamage: (rank) => {
        const st = get()
        if (!st.boss || st.boss.defeated) return
        const dmg = BOSS_DAMAGE[rank] || 10
        const hp = Math.max(0, st.boss.hp - dmg)
        if (hp <= 0) {
          set({ boss: { ...st.boss, hp: 0, defeated: true }, bossBuffs: st.bossBuffs + 1 })
          get().pushToast(st.boss.name.toUpperCase(), `Defeated before the week was out. Permanent +${Math.round(BOSS_BUFF_STEP * 100)}% XP secured.`, 'gold', { priority: 1 })
        } else {
          set({ boss: { ...st.boss, hp } })
        }
      },

      /* ════════════ V7 · UTILITY BELT ═══════════════════════════ */
      setBeltActive: (gadgetId) => set((st) => ({ beltActive: st.beltActive === gadgetId ? null : gadgetId })),

      /* ════════════ V9 · PERSISTENT SLOT RESOLUTION ════════════ */
      // Tick → award + the block stays green until midnight.
      resolveSlotDone: (wd, mins) => {
        const key = `${wd}:${mins}`
        const st = get()
        const taskId = st.schedule[key]
        const t = taskId ? st.tasks.find((x) => x.id === taskId) : null
        const cache = t ? { title: t.title, sector: t.sector, threat: t.threat } : { title: '—', sector: 'mind', threat: 'MEDIUM' }
        if (t) get().completeTask(t.id)
        const sched = { ...get().schedule }
        delete sched[key]
        set((s2) => ({ schedule: sched, slotResolutions: { ...s2.slotResolutions, [key]: { state: 'done', ...cache } } }))
      },
      // Cross → Entropy + the block stays red until midnight.
      resolveSlotFail: (wd, mins) => {
        const key = `${wd}:${mins}`
        const st = get()
        const taskId = st.schedule[key]
        const t = taskId ? st.tasks.find((x) => x.id === taskId) : null
        const cache = t ? { title: t.title, sector: t.sector, threat: t.threat } : { title: '—', sector: 'mind', threat: 'MEDIUM' }
        if (t) get().failRoutineTask(t.id) // applies chaos + graveyard + unschedules
        set((s2) => ({ slotResolutions: { ...s2.slotResolutions, [key]: { state: 'failed', ...cache } } }))
      },
      // Smoke Pellet → forgive a FAILED slot, reset it to a pending case.
      smokeResetSlot: (wd, mins) => {
        const key = `${wd}:${mins}`
        const st = get()
        const res = st.slotResolutions[key]
        if (!res || res.state !== 'failed') return false
        const next = { ...st.slotResolutions }
        delete next[key]
        set({ slotResolutions: next, failedCount: Math.max(0, st.failedCount - 1) })
        const id = get().addTask({ title: res.title, sector: res.sector, threat: res.threat, lockThreat: true })
        get().assignSlot(wd, mins, id)
        get().pushToast('VOSS', 'Vanished. The failure is forgiven — back to pending.', 'gold')
        return true
      },
      clearSlotResolutions: () => set({ slotResolutions: {} }),

      /* ════════════ V9 · QUICK-SCHEDULE (T hotkey) ═════════════ */
      setHoveredTask: (id) => set({ hoveredTaskId: id }),
      assignToTodayNextSlot: (taskId) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === taskId)
        if (!t) return false
        const wd = new Date().getDay()
        const nowMins = new Date().getHours() * 60 + new Date().getMinutes()
        // first empty 60-min slot from now until end of the patrol window
        for (let h = Math.max(5, Math.ceil(nowMins / 60)); h < 24; h++) {
          const mins = h * 60
          const key = `${wd}:${mins}`
          if (!st.schedule[key] && !st.slotResolutions[key]) {
            get().assignSlot(wd, mins, taskId)
            get().pushToast('VOSS', `Scheduled to today, ${String(h).padStart(2, '0')}:00.`, 'gold')
            return true
          }
        }
        get().pushToast('VOSS', 'No open slots left today.', 'blood')
        return false
      },

      /* ════════════ V8 · BINARY ROUTINE FAIL + SECOND DAWN ══════════ */
      // Red 'X' on a routine task → Entropy + the case rots in the Graveyard.
      failRoutineTask: (id) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === id)
        if (!t) return
        const { sector } = applyXp(st.sectors, t.sector, -ENTROPY_XP)
        set({
          sectors: sector,
          coins: Math.max(0, st.coins - ENTROPY_COINS),
          failedCount: st.failedCount + 1,
          streak: 0,
          lastFearToxin: Date.now(),
          tasks: st.tasks.filter((x) => x.id !== id),
          graveyard: [{ id: uid(), srcId: t.id, title: t.title, sector: t.sector, threat: t.threat, streakAtFail: st.streak, failedAt: Date.now() }, ...st.graveyard].slice(0, 60),
          closedTasks: [{ ...t, id: uid(), srcId: t.id, failed: true, rogue: null, closedDate: todayKey(), closedAt: Date.now() }, ...st.closedTasks].slice(0, 400),
          signal: st.signal?.taskId === id ? null : st.signal,
        })
        // unschedule it from the dispatch grid
        const sched = { ...get().schedule }
        Object.keys(sched).forEach((k) => { if (sched[k] === id) delete sched[k] })
        set({ schedule: sched })
        get().pushToast('VOSS', 'A failure. The case rots in the Graveyard now.', 'chaos')
      },
      // The Second Dawn — spend coins to revive a graveyard case, scarred green.
      reviveFromGraveyard: (graveId) => {
        const st = get()
        const g = st.graveyard.find((x) => x.id === graveId)
        if (!g) return false
        if (st.coins < DAWN_REVIVE_COST) {
          get().pushToast('VOSS', `A second dawn costs ${DAWN_REVIVE_COST} Marks. You do not have them.`, 'blood')
          return false
        }
        set({
          coins: st.coins - DAWN_REVIVE_COST,
          graveyard: st.graveyard.filter((x) => x.id !== graveId),
          failedCount: Math.max(0, st.failedCount - 1),
          streak: Math.max(st.streak, g.streakAtFail || 0),
        })
        get().addTask({ title: g.title, sector: g.sector, threat: g.threat, lockThreat: true })
        // tag the freshly-created task with a permanent Second Dawn scar
        set((s2) => ({ tasks: s2.tasks.map((t, i) => (i === 0 ? { ...t, dawnScar: true } : t)) }))
        get().pushToast('VOSS', 'Reborn — and forever scarred green. Do not waste this second life.', 'chaos')
        return true
      },

      /* ════════════ GOALS ═══════════════════════════════════════ */
      addGoal: (draft) => {
        const st = get()
        const plans = (draft.plans || []).map((p) => ({ ...p, id: p.id || uid() }))
        const needsPlan = !!draft.needsPlan
        const canActivate = activeGoals(st).length < GOAL_CAP && plans.length >= 1 && !needsPlan
        const status = canActivate ? 'active' : 'paused'
        const id = uid()
        const goal = {
          createdAt: Date.now(),
          createdDate: todayKey(),
          obstacle: { text: '', cause: null },
          deadline: null,
          perWeek: null,
          ...draft,
          id,
          plans,
          milestones: (draft.milestones || []).map(newMilestone),
          needsPlan,
          paid: false,
          weeksPaid: [],
          status,
          statusAt: Date.now(),
        }
        set((s) => ({ goals: [...s.goals, goal] }))
        return { ok: true, id, status }
      },
      // Unguarded patch (the wizard uses it to clear needsPlan). For status changes use activateGoal/pauseGoal/etc.
      updateGoal: (id, patch) => {
        if (!findGoal(get().goals, id)) return NOT_FOUND
        set((s) => ({ goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch, id: g.id } : g)) }))
        return { ok: true }
      },
      activateGoal: (id) => {
        const st = get()
        const g = findGoal(st.goals, id)
        if (!g) return NOT_FOUND
        if (g.status === 'active') return { ok: true }
        if (g.status === 'done' || g.status === 'dropped') return { ok: false, reason: 'closed' }
        if (g.needsPlan || !(g.plans || []).length) return { ok: false, reason: 'needs_plan' }
        if (activeGoals(st).length >= GOAL_CAP) return { ok: false, reason: 'cap' }
        patchGoal(id, () => ({ status: 'active', statusAt: Date.now() }))
        return { ok: true }
      },
      pauseGoal: (id) => {
        if (!findGoal(get().goals, id)) return NOT_FOUND
        patchGoal(id, () => ({ status: 'paused', statusAt: Date.now() }))
        return { ok: true }
      },
      dropGoal: (id, reason) => {
        const g = findGoal(get().goals, id)
        if (!g) return NOT_FOUND
        set((s) => ({
          goals: s.goals.map((x) => (x.id === id ? { ...x, status: 'dropped', statusAt: Date.now() } : x)),
          tasks: s.tasks.map((t) => (t.goalId === id ? { ...t, goalId: null, milestoneId: null } : t)),
        }))
        const why = (reason || '').trim()
        get().addJournal(why ? `Dropped goal "${g.title}": ${why}` : `Dropped goal "${g.title}".`, 'thought')
        return { ok: true }
      },
      retireGoal: (id) => {
        const g = findGoal(get().goals, id)
        if (!g) return NOT_FOUND
        if (g.kind !== 'ongoing') return { ok: false, reason: 'not_ongoing' }
        if (g.status !== 'active') return { ok: false, reason: g.status === 'paused' ? 'paused' : 'closed' }
        patchGoal(id, () => ({ status: 'done', statusAt: Date.now() }))
        get().addJournal(`Retired goal "${g.title}".`, 'thought')
        return { ok: true }
      },
      completeGoal: (id) => {
        const st = get()
        const g = findGoal(st.goals, id)
        if (!g) return NOT_FOUND
        if (g.kind !== 'finish') return { ok: false, reason: 'not_finish' }
        if (g.status !== 'active') return { ok: false, reason: g.status === 'paused' ? 'paused' : 'closed' }
        if ((g.milestones || []).some((m) => !m.done)) return { ok: false, reason: 'milestones_open' }
        const old = nightsBetween(g.createdDate, todayKey()) >= GOAL_DONE_MIN_NIGHTS
        const viaTask = (g.milestones || []).filter((m) => m.viaTask).length >= GOAL_DONE_MIN_TASK_MILESTONES
        const pay = old && viaTask && !g.paid
        let paidXp = 0
        let paidCoins = 0
        let unlocked = []
        let sectors = st.sectors
        if (pay) {
          paidXp = GOAL_DONE_XP
          paidCoins = GOAL_DONE_COINS
          const r = applyXp(st.sectors, g.sector, paidXp)
          sectors = r.sector
          unlocked = r.unlocked
        }
        set((s) => ({
          sectors,
          coins: s.coins + paidCoins,
          upgradesEarned: s.upgradesEarned + unlocked.length,
          goals: s.goals.map((x) => (x.id === id ? { ...x, status: 'done', statusAt: Date.now(), paid: x.paid || pay } : x)),
        }))
        unlocked.forEach((u) => get().pushToast('UPGRADE ACQUIRED', u, 'gold', { priority: 1 }))
        get().pushToast('VOSS', 'Goal complete. Fine. Set the next one.', 'gold', { priority: 3 })
        get().addJournal(`Completed goal "${g.title}".`, 'thought')
        return { ok: true, paidXp, paidCoins }
      },
      addPlan: (goalId, ifText, thenText) => {
        if (!findGoal(get().goals, goalId)) return NOT_FOUND
        patchGoal(goalId, (g) => ({ plans: [...(g.plans || []), { id: uid(), if: ifText, then: thenText }] }))
        return { ok: true }
      },
      removePlan: (goalId, planId) => {
        if (!findGoal(get().goals, goalId)) return NOT_FOUND
        patchGoal(goalId, (g) => ({ plans: (g.plans || []).filter((p) => p.id !== planId) }))
        return { ok: true }
      },
      addMilestone: (goalId, title) => {
        if (!findGoal(get().goals, goalId)) return NOT_FOUND
        patchGoal(goalId, (g) => ({ milestones: [...(g.milestones || []), newMilestone({ title })] }))
        return { ok: true }
      },
      // Hand tick: flips done/doneDate. Never pays anything.
      toggleMilestone: (goalId, msId) => {
        if (!findGoal(get().goals, goalId)) return NOT_FOUND
        patchGoal(goalId, (g) => ({
          milestones: (g.milestones || []).map((m) =>
            m.id === msId ? { ...m, done: !m.done, doneDate: m.done ? null : todayKey() } : m
          ),
        }))
        return { ok: true }
      },
      milestoneToTask: (goalId, msId) => {
        const g = findGoal(get().goals, goalId)
        const m = g && (g.milestones || []).find((x) => x.id === msId)
        if (!m) return null
        return get().addTask({ title: m.title, sector: g.sector, threat: 'MEDIUM', goalId, milestoneId: msId })
      },

      /* ════════════ V8 · THE JOURNAL ══════════════════════════ */
      addJournal: (text, kind = 'thought') => {
        const v = (text || '').trim()
        if (!v) return
        set((st) => ({ journal: [{ id: uid(), text: v, at: Date.now(), kind }, ...st.journal].slice(0, 300) }))
      },

      /* ════════════ V8 · FOCUS MODE TOGGLE ══════════════════════ */
      setFocusStrict: (strict) => set({ focusStrict: strict }),

      /* ════════════ V8 · THE WORKSHOP R&D ═════════════════════════ */
      startResearch: (projectId) => {
        const st = get()
        const proj = RESEARCH_PROJECTS.find((p) => p.id === projectId)
        if (!proj || st.research.some((r) => r.projectId === projectId) || st.unlockedResearch.includes(projectId)) return
        if (st.coins < proj.cost) { get().pushToast('VOSS', `The Workshop needs ${proj.cost} MK for that.`, 'blood'); return }
        set({ coins: st.coins - proj.cost, research: [...st.research, { projectId, startedAt: Date.now() }] })
        get().pushToast('VOSS', `${proj.name} is in development. Check back in ${RESEARCH_HOURS} hours.`, 'gold')
      },
      claimResearch: (projectId) => {
        const st = get()
        const r = st.research.find((x) => x.projectId === projectId)
        if (!r) return
        if (Date.now() - r.startedAt < RESEARCH_HOURS * 3600000) return
        const proj = RESEARCH_PROJECTS.find((p) => p.id === projectId)
        set({ research: st.research.filter((x) => x.projectId !== projectId), unlockedResearch: [...st.unlockedResearch, projectId] })
        if (proj?.kind === 'BUFF') set({ bossBuffs: get().bossBuffs + 0.5 }) // +5% folds into xpMult
        get().pushToast('VOSS', `Research complete: ${proj?.name}. Deployed.`, 'gold')
      },

      /* ════════════ V8 · AUDIO MUTE ═════════════════════════════ */
      toggleMute: () => set((st) => ({ muted: !st.muted })),

      /* ════════════ V8 · CRITICAL INTERROGATION ═══════════════════ */
      submitInterrogation: (text, failCount) => {
        get().addJournal(text, 'interrogation')
        // writing the reckoning refunds half the XP tonight's failures cost
        const st = get()
        const fx = st.lastFailXp?.date === todayKey() && !st.lastFailXp.refunded ? st.lastFailXp.bySector || {} : {}
        let sectors = st.sectors
        let relief = 0
        Object.entries(fx).forEach(([k, xp]) => {
          if (!sectors[k]) return
          const back = Math.round(xp * INTERROGATION_PENALTY_RELIEF)
          sectors = applyXp(sectors, k, back).sector
          relief += back
        })
        set({
          sectors,
          lastInterrogation: todayKey(),
          ...(relief > 0 ? { lastFailXp: { ...st.lastFailXp, refunded: true } } : {}),
        })
        if (relief > 0) get().pushToast('VOSS', `Written down. ${relief} XP back. Do not make me ask again.`, 'gold')
        else get().pushToast('VOSS', 'Written down. Tomorrow, no misses.', 'gold')
      },
      dismissInterrogation: () => set({ lastInterrogation: todayKey() }),

      // The brain-dump backlog is retired: its items become ordinary tasks.
      absorbWiretap: () => {
        const items = get().wiretap || []
        items.forEach((it) => {
          if (typeof it?.text === 'string' && it.text.trim()) get().addTask({ title: it.text, sector: 'mind', threat: 'MEDIUM' })
        })
        if (items.length) set({ wiretap: [] })
        return items.length
      },

      /* ════════════ THE FAMILY — real hand-offs ══════════════════ */
      // Hand a case to a real person. It stays in your Case File, marked
      // "with <name>", and is exempt from the overdue lock only until its
      // follow-up night. Closing it is still your job: confirm it's done.
      handOff: (id, to, followUpOn) => {
        const st = get()
        const t = st.tasks.find((x) => x.id === id)
        const name = (to || '').trim()
        if (!t || !name) return false
        if (st.signal?.taskId === id) {
          get().pushToast('VOSS', 'The Beacon is yours. It cannot be handed off.', 'blood')
          return false
        }
        const follow = followUpOn && followUpOn >= todayKey() ? followUpOn : shiftKey(todayKey(), HANDOFF_DEFAULT_NIGHTS)
        set({ tasks: st.tasks.map((x) => (x.id === id ? { ...x, assignedTo: name, followUpOn: follow } : x)) })
        get().pushToast('VOSS', `Handed to ${name}. I shall remind you to check on ${follow}.`, 'gold', { priority: 3 })
        return true
      },
      // Take a handed-off case back onto your own plate.
      takeBack: (id) =>
        set((st) => ({ tasks: st.tasks.map((t) => (t.id === id ? { ...t, assignedTo: null, followUpOn: null } : t)) })),

      /* ════════════ CRITICAL MUTATION PROTOCOL ════════════════════ */
      // Run on the rollover tick: any case locked >24h metastasises into a
      // Rogue — and that Rogue FEEDS the weekly boss. The tool itself is
      // never degraded (law 3: penalties cost the city, not the tool).
      mutateOverdueTasks: () => {
        const st = get()
        const ripe = st.tasks.filter(
          (t) => t.locked && !t.mutation && !t.done && t.lockedAt && Date.now() - t.lockedAt > MUTATION_AGE_MS
        )
        if (ripe.length === 0) return
        const mutatedIds = {}
        ripe.forEach((t) => {
          mutatedIds[t.id] = MUTATION_IDS[Math.floor(Math.random() * MUTATION_IDS.length)]
        })
        const feed = ripe.length * MUTATION_BOSS_HP
        const boss = st.boss && !st.boss.defeated
          ? { ...st.boss, hp: st.boss.hp + feed, maxHp: st.boss.maxHp + feed }
          : st.boss
        set({
          tasks: st.tasks.map((t) => (mutatedIds[t.id] ? { ...t, mutation: mutatedIds[t.id] } : t)),
          boss,
          lastFearToxin: Date.now(),
        })
        const first = MUTATIONS[mutatedIds[ripe[0].id]]
        const fed = boss && boss !== st.boss ? ` ${boss.name} grows stronger: +${feed} HP.` : ''
        get().pushToast(first.rogue.toUpperCase(), `${first.taunt}${fed}`, 'chaos', { alert: true, priority: 2 })
      },

      /* ════════════ V5 · COMMAND CONSOLE (Cmd+K) ═════════════════ */
      openWizard: (goalId = null, opts = {}) => set({
        wizard: { goalId, nonce: ++wizardNonce, ...(opts.step ? { step: opts.step } : {}) },
      }),
      closeWizard: () => set({ wizard: null }),

      /* ════════════ ALTER EGO (rebrand) ═══════════════════════════ */
      // Returns { ok } or { ok:false, reason:'name'|'emblem'|'accent' }.
      setIdentity: ({ name, emblem, accent }) => {
        const n = (name || '').trim()
        if (n.length < IDENTITY_NAME_MIN || n.length > IDENTITY_NAME_MAX) return { ok: false, reason: 'name' }
        if (!EMBLEMS.includes(emblem)) return { ok: false, reason: 'emblem' }
        if (!ACCENTS.includes(accent)) return { ok: false, reason: 'accent' }
        set({ identity: { name: n, emblem, accent, onboarded: true }, identityOpen: false })
        return { ok: true }
      },
      skipIdentity: () => set((st) => ({ identity: { ...st.identity, onboarded: true }, identityOpen: false })),
      openIdentity: () => set({ identityOpen: true }),
      closeIdentity: () => set({ identityOpen: false }),

      openCommand: () => set({ commandOpen: true }),
      closeCommand: () => set({ commandOpen: false }),
      toggleCommand: () => set((st) => ({ commandOpen: !st.commandOpen })),

      /* ── realism notice (Command Console) ── */
      markRealismShown: () => set({ realismShown: todayKey() }),
      // Park the newest open committed one-off that isn't pinned to Dispatch.
      moveNewestToBacklog: () => {
        const st = get()
        const scheduled = new Set(Object.values(st.schedule || {}))
        let pick = null
        for (const t of st.tasks) {
          if (t.done || t.recur !== RECUR.NONE || t.status === 'backlog' || t.assignedTo || scheduled.has(t.id)) continue
          if (!pick || t.createdAt > pick.createdAt) pick = t
        }
        if (!pick) return null
        get().setStatus(pick.id, 'backlog')
        return pick.id
      },

      /* ════════════ V5 · KEEPER'S WIRETAP (brain dump) ═══════════ */
      addWiretap: (text) => {
        const v = text.trim()
        if (!v) return
        set((st) => ({ wiretap: [{ id: uid(), text: v, at: Date.now() }, ...st.wiretap] }))
        get().pushToast('VOSS', 'Intercept logged to the Wiretap. Process it at the Archive.', 'hud')
      },
      removeWiretap: (id) => set((st) => ({ wiretap: st.wiretap.filter((w) => w.id !== id) })),
      // Promote raw intel into a real (backlog) case, then clear the intercept.
      processWiretap: (id, fields = {}) => {
        const st = get()
        const w = st.wiretap.find((x) => x.id === id)
        if (!w) return
        get().addTask({
          title: fields.title || w.text,
          sector: fields.sector || 'mind',
          threat: fields.threat || 'MEDIUM',
          status: 'backlog',
          goalId: fields.goalId || null,
        })
        set({ wiretap: st.wiretap.filter((x) => x.id !== id) })
      },

      /* ════════════ V5 · THE HOLD (kanban status moves) ═════════ */
      setStatus: (id, status) => {
        if (status === 'incarcerated') return get().completeTask(id) // door slams shut
        set((st) => ({
          tasks: st.tasks.map((t) => {
            if (t.id !== id) return t
            // leaving the backlog = committing to the case: the intake grace clock starts
            const committedAt = t.status === 'backlog' && status !== 'backlog' ? Date.now() : t.committedAt
            return { ...t, status, committedAt }
          }),
        }))
      },

      /* ════════════ THE WAGER (a choice, not a coin) ═════════════ */
      // Take the scar now…
      acceptScar: () => {
        const st = get()
        const deal = st.wager
        if (!deal || deal.state !== 'offered') return
        const { sector } = applyXp(st.sectors, deal.sector, -WAGER.scarXp)
        set({
          sectors: sector,
          coins: Math.max(0, st.coins - WAGER.scarCoins),
          wager: null,
          lastFearToxin: Date.now(),
        })
        get().pushToast('VOSS', `The scar is yours: −${WAGER.scarXp} XP, −${WAGER.scarCoins} MK. Start again tonight.`, 'chaos', { priority: 1 })
      },
      // …or bet tonight on it: close WAGER.target cases and walk away clean.
      takeWager: () => {
        const st = get()
        const deal = st.wager
        if (!deal || deal.state !== 'offered') return
        set({ wager: { ...deal, state: 'accepted', date: todayKey() } })
        get().pushToast('VOSS', `Double or nothing. Close ${WAGER.target} cases tonight.`, 'chaos', { priority: 1 })
      },

      /* ════════════════ MASK TOGGLE (duality) ═════════════════════ */
      setMode: (mode) => {
        set({ mode })
        get().pushToast('VOSS', pick(COACH.toast.generic), mode === 'day' ? 'gold' : 'blood')
      },
      toggleMode: () => get().setMode(get().mode === 'mask' ? 'day' : 'mask'),

      /* ════════════ DEEP WATCH (focus session) ══════════════ */
      startFocus: (taskId, duration = FOCUS_DEFAULT_MS) => {
        // capture the active focus discipline (the Ward strict vs the Keeper background)
        set({ focus: { active: true, taskId, duration, endsAt: Date.now() + duration, startedAt: Date.now(), strict: get().focusStrict } })
      },
      // Full session survived → bounty + complete the underlying task.
      completeFocus: () => {
        const f = get().focus
        if (!f) return
        set({ focus: null })
        const st = get()
        const task = st.tasks.find((t) => t.id === f.taskId)
        const sectorKey = task?.sector || 'mind'
        const { sector, unlocked } = applyXp(st.sectors, sectorKey, FOCUS_BOUNTY_XP)
        const log = [...st.completionLog]
        // the bounty adds points; the mission itself is counted once, by completeTask
        const extra = task ? 0 : 1
        const idx = log.findIndex((d) => d.date === todayKey())
        if (idx >= 0) log[idx] = { ...log[idx], points: log[idx].points + FOCUS_BOUNTY_XP, count: (log[idx].count || 0) + extra }
        else log.push({ date: todayKey(), points: FOCUS_BOUNTY_XP, count: extra })
        set({
          sectors: sector,
          coins: st.coins + FOCUS_BOUNTY_COINS,
          completionLog: log,
          upgradesEarned: st.upgradesEarned + unlocked.length,
        })
        get().bumpStreak()
        if (task) get().completeTask(task.id) // the task itself is neutralised
        unlocked.forEach((u) => get().pushToast('UPGRADE ACQUIRED', u, 'gold'))
        get().pushToast('VOSS', pick(COACH.toast.focusDone), 'gold')
      },
      // Focus broken (tab-away, early exit, mid-session reload) → Entropy penalty.
      breakFocus: () => {
        const f = get().focus
        if (!f) return
        set({ focus: null })
        const st = get()
        const task = st.tasks.find((t) => t.id === f.taskId)
        const sectorKey = task?.sector || 'mind'
        const { sector } = applyXp(st.sectors, sectorKey, -FOCUS_BREAK_XP_PENALTY)
        set({
          sectors: sector,
          coins: Math.max(0, st.coins - FOCUS_BREAK_COIN_PENALTY),
          streak: 0,
          lastFearToxin: Date.now(),
        })
        // "Starting now" was a promise: abandoning the session breaks it.
        const broken = get().coach.promises.filter((p) => p.kind === 'starting' && p.status === 'open' && p.taskId === f.taskId)
        get().settlePromises({ broken })
        get().pushToast('VOSS', pick(COACH.toast.focusBroke), 'chaos')
      },

      /* ════════════ CRITICAL WING (rogue profiling) ═════════════════ */
      tagFailure: (closedId, rogue) => {
        const st = get()
        set({
          closedTasks: st.closedTasks.map((t) => (t.id === closedId ? { ...t, rogue } : t)),
          rogueStats: { ...st.rogueStats, [rogue]: (st.rogueStats[rogue] || 0) + 1 },
        })
      },

      /* ════════════ FOUNDATION — Contingencies contingencies ═════ */
      addContingency: (tpl) =>
        set((st) => ({ contingencies: [...st.contingencies, { ...tpl, enabled: true, armed: true, addedAt: Date.now() }] })),
      removeContingency: (id) =>
        set((st) => ({ contingencies: st.contingencies.filter((c) => c.id !== id) })),
      toggleContingency: (id) =>
        set((st) => ({ contingencies: st.contingencies.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)) })),
      // Basic evaluator — extended with real triggers when the vault UI ships.
      isSectorLocked: (sectorKey) => {
        // A contingency may lock a sector; placeholder hook for the lockout UI.
        return get().contingencies.some(
          (c) => c.enabled && c.armed && c.then?.type === 'lockSector' && c.then.sector === sectorKey
        )
      },

      /* ════════════ FOUNDATION — suit Telemetry (biometrics) ═══ */
      setBiometrics: (sleep, soreness) => {
        const recovery = sleep < RECOVERY_SLEEP_THRESHOLD || soreness >= RECOVERY_SORENESS_THRESHOLD
        set({ biometrics: { date: todayKey(), sleep, soreness, recovery } })
        if (recovery)
          get().pushToast('VOSS', 'Engaging Recovery Mode. Tonight we heal, not hunt.', 'gold')
        return recovery
      },

      /* ──────────────── THE VAULT (export / import) ──────────── */
      // The save as a downloadable JSON string (persisted data only).
      exportSave: () => buildSaveText(persistedSlice(get())),

      // Replace the save with already-validated data (see readSaveText). The
      // current save is first copied to localStorage[PREIMPORT_KEY] so an
      // import can always be undone by hand.
      importSave: (data) => {
        try {
          const cur = localStorage.getItem(STORAGE_KEY)
          if (cur) localStorage.setItem(PREIMPORT_KEY, cur)
        } catch (e) {
          /* storage unavailable — continue */
        }
        const { data: clean } = normalizeState(data, initialData())
        nightEndsHour = clean.nightEndsHour ?? NIGHT_ENDS_HOUR
        set({ ...clean, toasts: [], contextTaskId: null, commandOpen: false, beltActive: null, hoveredTaskId: null, coachCheckin: null })
        get().pushToast('VOSS', 'Save restored. Pick up where you left off.', 'gold')
        return true
      },

      hardReset: () => {
        nightEndsHour = NIGHT_ENDS_HOUR
        // the WIPE is absolute — even the scars go
        set({ ...initialData(), toasts: [], contextTaskId: null, commandOpen: false, beltActive: null, hoveredTaskId: null, coachCheckin: null })
      },

      // The hour the night ends (local). Rollover only ever moves forward, so
      // changing this never replays or skips a night's penalties twice.
      setNightEndsHour: (h) => {
        const hour = Math.min(6, Math.max(0, Math.round(Number(h) || 0)))
        nightEndsHour = hour
        set({ nightEndsHour: hour })
        get().pushToast('VOSS', `Your day now ends at ${String(hour).padStart(2, '0')}:00.`, 'gold')
      },
    }),
    {
      name: STORAGE_KEY,
      // v1 = Phase 0: local night keys, Signal rules, validated saves.
      // v2 = Phase 1: cut features' keys dropped, hand-offs use real names.
      // v3 = Phase 3: Detective Board cores/subs migrate into goals.
      // v4 = Phase 2 rebrand: storage key and every DC-named id renamed (legacyKeys.js).
      // v5 = Phase 4: locks, the Beacon and the Wager retired (lib/retire.js).
      version: 5,
      // Older saves (v0) are normalised against the defaults; nothing is lost
      // except damaged cases and an in-flight focus session.
      migrate: (persisted) => normalizeState(persisted, initialData()).data,
      partialize: (st) => persistedSlice(st),
      onRehydrateStorage: () => (st) => {
        if (st) dropLegacyKeys() // the save now lives under the new key
        if (st && Number.isFinite(st.nightEndsHour)) nightEndsHour = st.nightEndsHour
      },
    }
  )
)

/* ─────────────────────── DERIVED SELECTORS ─────────────────────── */
export const selectCompositeLevel = (st) =>
  SECTOR_ORDER.reduce((sum, k) => sum + st.sectors[k].lvl, 0)

// Build a continuous 30-day series for Recharts (zero-filled).
export function build30DaySeries(log) {
  const map = new Map(log.map((d) => [d.date, d]))
  const out = []
  const today = todayKey()
  for (let i = 29; i >= 0; i--) {
    const key = shiftKey(today, -i)
    const d = keyToDate(key)
    const entry = map.get(key)
    out.push({
      date: key,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      points: entry?.points || 0,
      count: entry?.count || 0,
    })
  }
  return out
}

// The Long Watch — a continuous 365-day grid for the heatmap.
// Each cell: { date, points, count, critical }. Zero-filled.
export function build365Series(log) {
  const map = new Map(log.map((d) => [d.date, d]))
  const out = []
  const today = todayKey()
  for (let i = 364; i >= 0; i--) {
    const key = shiftKey(today, -i)
    const e = map.get(key)
    out.push({ date: key, points: e?.points || 0, count: e?.count || 0, critical: e?.critical || 0 })
  }
  return out
}

export { sortByThreat } from './lib/tasks'

// HeroPanel image tiers (1–5) derived from sector mastery.
// Empire = Wealth+Allies · Machine = Project · Body = Body+Mind.
export const selectTiers = (st) => ({
  empireLevel: levelToTier(Math.round((st.sectors.wealth.lvl + st.sectors.allies.lvl) / 2)),
  machineLevel: levelToTier(st.sectors.project.lvl),
  bodyLevel: levelToTier(Math.round((st.sectors.body.lvl + st.sectors.mind.lvl) / 2)),
})

// The Rogue defeating you most (by tagged-failure count). null if none tagged.
export function dominantRogue(rogueStats) {
  let best = null
  let max = 0
  for (const k of ROGUE_ORDER) {
    if ((rogueStats[k] || 0) > max) { max = rogueStats[k]; best = k }
  }
  return best
}

// Failed, archived tasks that still need a Rogue assigned in the Ward.
export function untaggedFailures(closedTasks) {
  return closedTasks.filter((t) => t.failed && !t.rogue)
}
