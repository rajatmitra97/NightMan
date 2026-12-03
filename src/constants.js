/* ═══════════════════════════════════════════════════════════════════
   VIGIL  ·  constants & lore
   The numbers are the religion. Everything is earned, slowly.
   ═══════════════════════════════════════════════════════════════════ */

// ─── THE TRINITY (+ supporting sectors) ──────────────────────────────
// Vigilante (Body), the Estate (Wealth), Detective (Mind) are the Trinity.
// Allies / Soul / Project deepen the world without diluting the core.
export const SECTORS = {
  body: {
    key: 'body',
    name: 'The Body',
    house: 'VIGILANTE',
    sigil: '☠',
    roman: 'I',
    accent: '#c0392b', // teal — Body / Combat
    tw: 'acid',
    blurb: 'Forge the weapon. The flesh is the first suit.',
  },
  mind: {
    key: 'mind',
    name: 'The Mind',
    house: 'DETECTIVE',
    sigil: '?',
    roman: 'II',
    accent: '#a83423', // night-cyan — Mind / Detective
    tw: 'acid',
    blurb: 'Every sharp mind started as a child who read.',
  },
  wealth: {
    key: 'wealth',
    name: 'The Empire',
    house: 'THE ESTATE',
    sigil: '$',
    roman: 'III',
    accent: '#D73423', // crimson — Wealth / Priority
    tw: 'gold',
    blurb: 'Old money built the lair. Build your own.',
  },
  allies: {
    key: 'allies',
    name: 'The Allies',
    house: 'THE FAMILY',
    sigil: '✦',
    roman: 'IV',
    accent: '#9c5248', // night-slate
    tw: 'ember',
    blurb: "No one becomes who they're training to be alone.",
  },
  soul: {
    key: 'soul',
    name: 'The Soul',
    house: 'THE VOW',
    sigil: '✝',
    roman: 'V',
    accent: '#b06a60', // pale slate — The Vow
    tw: 'chaos',
    blurb: 'The rule that keeps the hunter human.',
  },
  project: {
    key: 'project',
    name: 'The Machine',
    house: 'THE WORKSHOP',
    sigil: '⛭',
    roman: 'VI',
    accent: '#b8341c', // deep rust — the Machine
    tw: 'gold',
    blurb: 'Drives the Night Rider build. Forged nightly.',
  },
}

export const SECTOR_ORDER = ['body', 'mind', 'wealth', 'allies', 'soul', 'project']
export const LEVELS_PER_SECTOR = 30

// ─── THREAT LEVELS (Task Cruciality) ─────────────────────────────────
// Higher rank = sorted to the top, more XP, more Marks, worse penalty.
export const THREAT = {
  LOW: {
    key: 'LOW',
    label: 'Low',
    rank: 0,
    xp: 6,
    coins: 1,
    penalty: 4,
    color: '#9c5248', // night-slate
    tw: 'ash',
    tag: 'PETTY CRIME',
  },
  MEDIUM: {
    key: 'MEDIUM',
    label: 'Medium',
    rank: 1,
    xp: 12,
    coins: 2,
    penalty: 9,
    color: '#a83423', // night-cyan
    tw: 'bone-dim',
    tag: 'ORGANIZED',
  },
  HIGH: {
    key: 'HIGH',
    label: 'High',
    rank: 2,
    xp: 22,
    coins: 4,
    penalty: 18,
    color: '#D73423', // crimson — major threat
    tw: 'gold',
    tag: 'MAJOR THREAT',
  },
  CRITICAL: {
    key: 'CRITICAL',
    label: 'Critical',
    rank: 3,
    xp: 40,
    coins: 8,
    penalty: 34,
    color: '#D62516', // night-blood
    tw: 'blood',
    tag: 'CRITICAL-LEVEL',
  },
}
export const THREAT_ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']

/* ═══════════════════════════════════════════════════════════════════
   PHASE 0 // RULES OF ENGAGEMENT — the exploits are closed.
   ═══════════════════════════════════════════════════════════════════ */
// The night ends at dawn, not at midnight. Work done before this local hour
// still belongs to the night before. Adjustable in the Vault.
export const NIGHT_ENDS_HOUR = 4
export const NIGHT_ENDS_OPTIONS = [0, 1, 2, 3, 4, 5, 6]
// A freshly committed case can be corrected or struck for 10 minutes. After
// that its threat is locked, and abandoning it counts as a failure.
export const INTAKE_GRACE_MS = 10 * 60 * 1000
// The Beacon: one per night, only for cases worth lighting the sky for.
export const SIGNAL_THREATS = ['HIGH', 'CRITICAL']
// An unanswered Signal costs this multiple of the case's own penalty.
export const SIGNAL_MISS_MULT = 2

// ─── PATROL ROUTES (recurrence) ──────────────────────────────────────
export const RECUR = {
  NONE: 'NONE',
  DAILY: 'DAILY',
  WEEKLY: 'WEEKLY',
  CUSTOM: 'CUSTOM', // uses days[] (0=Sun .. 6=Sat)
}
export const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
export const WEEKDAYS_FULL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// ─── UPGRADE LADDERS — ~30 tiny rungs per sector ─────────────────────
// You do not become the Mask in a week.
export const UPGRADES = {
  body: [
    'stretch & breathe', 'push-up form drilled', 'first cold shower',
    '8 hrs sleep, three nights', 'boxing wraps acquired', 'bag work fundamentals',
    'first 5 km walk', 'boxing: jab + cross', 'ten clean pull-ups',
    'mobility routine, daily', 'first 5 km run', 'bodyweight squat: 100',
    'first sparring round', 'grappling basics', 'swim 1 km',
    'weighted vest training', 'rope climb: 5 m', 'first 10 km run',
    'deadlift: bodyweight', 'breath-hold: 2 min', 'a month without skipping',
    'early morning sessions', 'the long run I', 'the long run II',
    'the long run III', 'cold-water endurance', 'a week of perfect sleep',
    'half marathon', 'a skill you once feared', 'THE STRONGEST YOU HAVE BEEN',
  ],
  mind: [
    'library card', 'casefile journaling', "rubik's cube under 2 min",
    'GTD inbox zero', 'first language: latin', 'memory palace I',
    'deduction trees', 'encrypted notebook', 'second language: japanese',
    'third language: russian', 'speed reading: 600 wpm', 'lockpicking basics',
    'lockpicking: tubular', 'criminology textbook I', 'criminology textbook II',
    'forensic pathology I', 'ciphers: classical', 'ciphers: modern',
    'psych: behavioral analysis', 'interrogation: layered', 'polygraph defeat',
    'hypnotic suggestion', 'the quiet mind defense', 'AI/ML for pattern mapping',
    'first archive build', 'pattern recognition v1', 'city-scale listening post',
    'predictive model', 'the great equation', 'THE CLEAREST MIND IN ASHMOOR',
  ],
  wealth: [
    '$1k saved', 'first index fund', 'side income I',
    '$10k saved', 'tax filed clean', 'small business loan',
    'first warehouse property', 'patent: file one', 'patent: file three',
    'first hire', '10 employees', 'Series A funded',
    'first big client', 'six months of runway', 'debt-free',
    'first office', 'a home of your own', '$1M net worth',
    '$10M net worth', 'a team that runs without you', 'first company sold',
    'a second venture', 'an angel investment', 'a mentor to founders',
    '$100M net worth', 'the Estate (CEO)', 'the old house restored',
    'the Lair (lit)', 'a foundation that outlives you', 'FREE TO CHOOSE YOUR WORK',
  ],
  allies: [
    'the Keeper answers the bell', 'the Keeper makes tea', 'first true friend',
    'the Workshop: small consult', 'the Workshop: real work', 'the Workshop: full alliance',
    'call a friend you miss', 'a weekly call, kept', 'host a dinner',
    'apologise first', 'a mentor of your own', 'a peer you can call at 3 a.m.',
    'teach someone a skill', 'someone you mentor succeeds', 'an accountability partner',
    'join a club or team', 'lead a small project', 'a family ritual, weekly',
    'repair a broken friendship', 'help a stranger, unasked', 'a crew you trust',
    'introduce two people who need each other', 'show up when it is hard', 'a friend for ten years',
    'a community that knows your name', 'a network across cities', 'old rivals, now friends',
    'the household, complete', 'people who would cross town for you', 'THE WORLD STANDS WITH YOU',
  ],
  soul: [
    'grieve, finally', 'first quiet hour', 'one promise kept',
    'the do-no-harm rule, firm', 'forgive someone who hurt you (try)', 'a journal, daily',
    'a week without your phone at night', 'volunteer once', 'volunteer monthly',
    'a cause you fund every month', 'a long walk with no destination', 'anonymous gifts: ten',
    'anonymous gifts: hundred', 'therapy or a coach, started', 'a hard truth, faced',
    'a retreat in silence', 'thank someone who shaped you', "sit with someone who is grieving",
    'do not strike in anger I', 'do not strike in anger II', 'do not strike in anger III',
    'the one tear, allowed', 'joy, briefly', 'love, briefly',
    'love, sustained', 'say the words, aloud', 'let someone hold you',
    'the child you were: held', 'the past: at peace', 'BECOME, FULLY',
  ],
  project: [
    'the frame', 'wheels: trued', 'front forks',
    'rear shock', 'handlebars and controls', 'first ignition',
    'armored fairing I', 'armored fairing II', 'smoke canister rig',
    'turbo installed', 'quick-release seat', 'reinforced crash bars',
    'night optics: forward', 'pannier: left', 'pannier: right',
    'touring mode: locked', 'touring mode: extended', 'matte stealth coating',
    'EMP shielding', 'winch hook', 'navigation: city',
    'navigation: pursuit', 'all-weather package', 'long-range tank',
    'long-range tank II', 'long-range tank III', 'sidecar module',
    'satellite uplink (on bike)', 'VANTABLACK coat', 'THE NIGHT RIDER (FINAL)',
  ],
}

// XP needed for each level within a sector (slow ratchet).
export const xpForLevel = (lvl) => 40 + lvl * 18

// Composite codename progression by total mastery (0–180 levels).
export const STAGES = [
  { at: 0, codename: 'The Witness', stage: 'before the training' },
  { at: 12, codename: 'The Wanderer', stage: 'searching the world' },
  { at: 30, codename: 'The Apprentice', stage: 'learning the craft' },
  { at: 55, codename: 'The Returned', stage: 'ashmoor, reclaimed' },
  { at: 85, codename: 'The Watchman', stage: 'the mask, first worn' },
  { at: 120, codename: 'The Sentinel', stage: 'ashmoor sleeps easier' },
  { at: 160, codename: 'The Legend', stage: 'more than one person' },
  // the final codename is the user's own alter-ego name (selectStage swaps it in)
  { at: 180, codename: 'YOUR NAME', stage: 'becoming, complete' },
]

// ─── THE SHADOW — the antagonist who mocks and, rarely, praises ────
export const SHADOW_GENERIC = [
  'You are still the one who watched and did nothing.',
  'You call it rest. I call it the place you hide.',
  'Plans are cheap. I have watched you buy a hundred.',
  'You want the name without the nights that earn it.',
  'Wanting is nothing. Doing is everything. You mostly want.',
  'You lack the nerve to do the boring thing again.',
  'Time does not wait for your motivation.',
  'I have seen you try. It was brief.',
  'You wear the mask but you do not keep the vigil.',
  'An emblem is not a promise. Not until you keep it.',
  'Your excuses are patient. You are not.',
  'I have outlasted people far more disciplined than you.',
  'You think waiting is wisdom. It is fear with good posture.',
  'The ones who win do not check their phones. They prepare.',
]
export const SHADOW_PRAISE = [
  'Adequate. Do it again, ten thousand times.',
  'You begin to understand. The path is long.',
  'Something steady in you tonight. Do not waste it.',
  'I have seen worse become legend. Continue.',
  'You are not finished. But you are no longer easy.',
]

// ─── KEEPER — the conscience, the notifications, the steady hand ─────
export const KEEPER = {
  greeting: [
    'The lair is cold, friend. Shall we begin?',
    'A new night. Ashmoor has not improved in your absence.',
  ],
  signalUp: [
    'Excuse me, friend. A priority target needs you now.',
    'The Beacon is lit. I have laid out the mask.',
  ],
  done: [
    'Well struck. I shall log it in the case file.',
    'One less, friend. Ashmoor notices, even if it never thanks you.',
  ],
  critical: [
    'A critical threat is loose in your case file, friend. I would not sleep on it.',
  ],
  fail: [
    'It pains me to report it: a mission has failed. You were not raised to quit.',
  ],
  focusBroke: [
    'You broke focus. Entropy thrives on a wandering mind.',
    'Deep Watch collapsed. Discipline is a muscle, friend, and you just dropped the weight.',
  ],
  focusDone: [
    'A full watch, uninterrupted. This is the work that builds legends.',
    'Ninety minutes of pure focus. Even the Shadow would struggle to mock that.',
  ],
  day: [
    'The board awaits, friend. Do try to smile for the cameras.',
    'An Estate matter. Profitable, if dull.',
  ],
  mask: [
    'The mask suits you tonight. Ashmoor is restless.',
    'Down to the lair, then. The city will not save itself.',
  ],
}

/* ═══════════════════════════════════════════════════════════════════
   MASK TOGGLE — Contextual Duality. Two identities, two schedules.
   ═══════════════════════════════════════════════════════════════════ */
export const MODES = {
  day: {
    key: 'day',
    label: 'THE DAY SELF',
    sub: 'The Estate',
    tagline: 'wealth · diplomacy · the public face',
    accent: '#D73423',
    sectors: ['wealth', 'allies', 'soul'],
  },
  mask: {
    key: 'mask',
    label: 'THE MASK',
    sub: 'The Sentinel Protocol',
    tagline: 'body · mind · the machine · deep work',
    accent: '#D62516',
    sectors: ['body', 'mind', 'project', 'soul'],
  },
}
// Which threat levels each identity concerns itself with.
export const MODE_THREATS = {
  day: ['LOW', 'MEDIUM'], // administrative, diplomatic
  mask: ['MEDIUM', 'HIGH', 'CRITICAL'], // violence, deep work, extremity
}

/* ═══════════════════════════════════════════════════════════════════
   DEEP WATCH — Flow-state deep work. Break focus, pay the price.
   ═══════════════════════════════════════════════════════════════════ */
export const FOCUS_DURATIONS = [
  { label: '25 · RECON', ms: 25 * 60 * 1000 },
  { label: '50 · STAKEOUT', ms: 50 * 60 * 1000 },
  { label: '90 · FULL PATROL', ms: 90 * 60 * 1000 },
]
export const FOCUS_DEFAULT_MS = 90 * 60 * 1000
export const FOCUS_BOUNTY_XP = 60 // on top of the task's own reward
export const FOCUS_BOUNTY_COINS = 6
export const FOCUS_BREAK_XP_PENALTY = 50 // brutal — this is the whole point
export const FOCUS_BREAK_COIN_PENALTY = 8

/* ═══════════════════════════════════════════════════════════════════
   THE WARD — personify your failures. Give the obstacle a face.
   ═══════════════════════════════════════════════════════════════════ */
export const ROGUES = {
  fog: {
    key: 'fog',
    name: 'The Fog',
    cause: 'Analysis paralysis · overthinking',
    color: '#00ff41',
    glyph: '?',
  },
  frost: {
    key: 'frost',
    name: 'The Frost',
    cause: 'Burnout · apathy · the cold',
    color: '#5fd0e6',
    glyph: '❄',
  },
  lure: {
    key: 'lure',
    name: 'The Lure',
    cause: 'Distraction · pleasure · the scroll',
    color: '#46c46e',
    glyph: '✿',
  },
  weight: {
    key: 'weight',
    name: 'The Weight',
    cause: 'Physical exhaustion · broken body',
    color: '#b3681f',
    glyph: '⊗',
  },
}
export const ROGUE_ORDER = ['fog', 'frost', 'lure', 'weight']

// the Shadow adapts its mockery to whichever Rogue defeats you most.
export const SHADOW_ROGUE = {
  fog: 'You drowned in your own questions. The Fog did not even need to try.',
  frost: 'You went cold. Apathy is a death the Frost would envy.',
  lure: 'You let something shiny steal the night from your future. Pathetic.',
  weight: 'Your body broke before your will was tested. The Weight would be ashamed for you.',
}

/* ═══════════════════════════════════════════════════════════════════
   FOUNDATION (store-scaffolded this round; full UI to follow)
   ═══════════════════════════════════════════════════════════════════ */
// Contingencies — pre-committed if/then traps for your weaker future self.
export const CONTINGENCY_TEMPLATES = [
  {
    id: 'body-collapse',
    label: 'If Body falters 3 days → lock Wealth',
    when: { type: 'sectorStall', sector: 'body', days: 3 },
    then: { type: 'lockSector', sector: 'wealth' },
    cost: 25,
  },
  {
    id: 'signal-missed',
    label: 'If a Beacon task is missed → −100 MK + Dread',
    when: { type: 'signalMissed' },
    then: { type: 'coinPenalty', amount: 100, fearGas: true },
    cost: 25,
  },
]

// suit Telemetry — biometric-adaptive difficulty.
export const RECOVERY_SLEEP_THRESHOLD = 5 // hours
export const RECOVERY_SORENESS_THRESHOLD = 7 // 1–10

/* ═══════════════════════════════════════════════════════════════════
   HERO PANEL — visual progression tiers (1–5) from sector mastery.
   Empire = Wealth/Admin · Machine = Tech/Tools · Body = Fitness/Mind.
   ═══════════════════════════════════════════════════════════════════ */
export const TIER_MAX = 5
// 0–30 sector levels → a 1–5 image tier.
export const levelToTier = (lvl) => Math.min(TIER_MAX, Math.max(1, Math.floor(lvl / 6) + 1))

/* ═══════════════════════════════════════════════════════════════════
   PREP TIME — The Mask never fails with prep time. Invoke it, and the
   stakes multiply. Abandon a prepped task and Entropy feasts.
   ═══════════════════════════════════════════════════════════════════ */
export const PREP_DEFAULT_MS = 15 * 60 * 1000 // 15 minutes
export const PREP_OPTIONS = [
  { label: '15 MIN', ms: 15 * 60 * 1000 },
  { label: '30 MIN', ms: 30 * 60 * 1000 },
  { label: '60 MIN', ms: 60 * 60 * 1000 },
]
// Base Entropy penalty for abandoning a task; ×10 once prep is invoked.
export const ENTROPY_XP = 8
export const ENTROPY_COINS = 3
export const PREP_PENALTY_MULT = 10

/* ═══════════════════════════════════════════════════════════════════
   PUBLIC-FACE ALIBIS — issued to the press to bury a failure.
   ═══════════════════════════════════════════════════════════════════ */
export const ALIBIS = [
  'Fell out of a yacht with the entire Russian Ballet. Twice.',
  'Bought the bank to fire one rude teller. Got distracted buying the city block.',
  'Was “test-driving” six Lamborghinis simultaneously for charity.',
  'Trapped under a very expensive supermodel at a very exclusive gala.',
  'Lost a weekend to a high-stakes baccarat game in Monaco. Won a vineyard.',
  'Accidentally funded an opera, then had to attend the entire opera.',
  'Mistook a board meeting for a wine tasting. Regret nothing.',
  'Was photographed asleep in a fountain outside a members-only club. As one is.',
]

/* ═══════════════════════════════════════════════════════════════════
   THE ARMORY — gadgets bought with Marks.
   Each unfolds, transformer-style, and deploys with a flourish.
   icon = lucide-react component name (resolved in Armory.jsx).
   perk is mostly morale/flavor; the collection itself is the reward.
   ═══════════════════════════════════════════════════════════════════ */
export const GADGETS = [
  { id: 'grapnel', name: 'Grapnel Gun', class: 'TRAVERSAL', cost: 40, icon: 'Anchor',
    desc: 'Magnesium-grade jump line. Ascend five stories in 1.2 seconds.',
    perk: 'Morale: the city gets smaller.' },
  { id: 'star', name: 'Throwing Star', class: 'OFFENSE', cost: 65, icon: 'Send',
    desc: 'Balanced tri-edge, returns to hand. Now with a tracer payload.',
    perk: 'Marks a target. It cannot hide.' },
  { id: 'smoke', name: 'Smoke Pellets', class: 'EVASION', cost: 55, icon: 'Cloud',
    desc: 'Vanish mid-sentence. Leave them guessing.',
    perk: 'Disengage on your terms.' },
  { id: 'gel', name: 'Explosive Gel', class: 'BREACH', cost: 85, icon: 'Flame',
    desc: 'Sprayable, shapeable, detonated on command. Mind the walls.',
    perk: 'No door is truly locked.' },
  { id: 'optics', name: 'Field Optics', class: 'RECON', cost: 110, icon: 'ScanEye',
    desc: 'Mask lenses with multi-spectral overlay. See what they hide.',
    perk: 'Evidence highlights itself.' },
  { id: 'emp', name: 'EMP Charge', class: 'SABOTAGE', cost: 140, icon: 'Zap',
    desc: 'Localized pulse. Every camera on the block goes dark.',
    perk: 'Surveillance is now optional.' },
  { id: 'cloak', name: 'Glide Cloak', class: 'MOBILITY', cost: 175, icon: 'Bird',
    desc: 'Rigidifies on current. Gliding is just falling with intent.',
    perk: 'Arrive from above. Always above.' },
  { id: 'rider', name: 'Night Rider', class: 'VEHICLE', cost: 240, icon: 'Bike',
    desc: 'A touring bike built for long nights. It does not need the road.',
    perk: 'The Night Rider answers to you.' },
]

/* ═══════════════════════════════════════════════════════════════════
   V5 // KEEPER INTEGRATION
   ═══════════════════════════════════════════════════════════════════ */

// ── Task pipeline status ──────────────────────────
export const STATUS = {
  backlog: { key: 'backlog', label: 'Intel Gathered', sub: 'BACKLOG', color: '#9c5248' },
  patrol: { key: 'patrol', label: 'On Patrol', sub: 'IN PROGRESS', color: '#D73423' },
  incarcerated: { key: 'incarcerated', label: 'Incarcerated', sub: 'DONE', color: '#D62516' },
}
export const STATUS_ORDER = ['backlog', 'patrol', 'incarcerated']

// ── Command Console quick threat tiers (3-pick UI maps to full ladder) ─
export const CONSOLE_THREATS = [
  { key: 'LOW', label: 'STREET' },
  { key: 'HIGH', label: 'ROGUE' },
  { key: 'CRITICAL', label: 'CRITICAL' },
]

// ── Omnibar parser token tables ──────────────────────────────────────
// #tokens → sector. Includes lore aliases (machine→project, etc.).
export const SECTOR_TOKENS = {
  body: 'body', vigilante: 'body', fitness: 'body', combat: 'body',
  mind: 'mind', detective: 'mind', intel: 'mind', study: 'mind',
  wealth: 'wealth', empire: 'wealth', money: 'wealth', day: 'wealth',
  allies: 'allies', family: 'allies', team: 'allies',
  soul: 'soul', vow: 'soul',
  project: 'project', machine: 'project', rider: 'project', tech: 'project',
}
// !tokens → threat level.
export const THREAT_TOKENS = {
  critical: 'CRITICAL', crit: 'CRITICAL', max: 'CRITICAL',
  rogue: 'HIGH', high: 'HIGH', major: 'HIGH',
  street: 'LOW', low: 'LOW', minor: 'LOW',
  medium: 'MEDIUM', standard: 'MEDIUM',
}
// schedule keywords (lowercased) → relative day offset
export const SCHEDULE_TOKENS = { today: 0, tonight: 0, tomorrow: 1 }
// recurrence keywords
export const RECUR_TOKENS = { daily: 'DAILY', everyday: 'DAILY', weekly: 'WEEKLY' }

// ── The Long Watch — 365-day completion heatmap intensity ──────────
// buckets by daily XP; critical days glow crimson regardless of volume.
export const HEATMAP_LEVELS = [
  { min: 0, color: '#120505', label: 'dark' },        // empty
  { min: 1, color: '#3a0a07', label: 'faint' },       // low — dried blood
  { min: 25, color: '#7a160e', label: 'active' },     // mid
  { min: 55, color: '#c0291a', label: 'strong' },     // high
  { min: 90, color: '#ff3422', label: 'relentless' }, // neon red
]
export const HEATMAP_CRITICAL = '#ff2b2b' // a critical night — glowing red

// ── the Wager — offered when a 7-night streak shatters ─────────────
// No coin flip: a choice. Take the scar now, or bet the next night on it.
export const WAGER_STREAK = 7
export const WAGER = {
  scarXp: 30, // take the scar now
  scarCoins: 12,
  target: 3, // double or nothing: close this many cases the next night…
  // …win and walk away clean; miss and pay double the scar
}

/* ═══════════════════════════════════════════════════════════════════
   THE WATCH GRID — the weekly schedule.
   Days run Mon→Sun; the vertical axis is the patrol window in 30/60-min
   blocks. Slots key on (weekday, minutesFromMidnight) so the routine
   repeats every week.
   ═══════════════════════════════════════════════════════════════════ */
// JS getDay(): 0=Sun … 6=Sat. The grid presents Monday-first.
export const DISPATCH_DAYS = [
  { wd: 1, label: 'MON' },
  { wd: 2, label: 'TUE' },
  { wd: 3, label: 'WED' },
  { wd: 4, label: 'THU' },
  { wd: 5, label: 'FRI' },
  { wd: 6, label: 'SAT' },
  { wd: 0, label: 'SUN' },
]
export const DISPATCH_START_HOUR = 5 // 05:00
export const DISPATCH_END_HOUR = 24 // 24:00 (midnight)
export const GRANULARITIES = [
  { label: '30 MIN', minutes: 30 },
  { label: '1 HOUR', minutes: 60 },
]
// slot identity → repeats weekly
export const slotKey = (wd, mins) => `${wd}:${mins}`
export const fmtSlot = (mins) =>
  `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`

export const KEEPER_CALL = [
  "KEEPER'S CALL. Your watch window is open. Move.",
  'The schedule is law. This block is live. Begin the objective NOW.',
  'Dispatch confirms: your slot just opened. Ashmoor will not wait.',
]

/* ═══════════════════════════════════════════════════════════════════
   THE FAMILY — real hand-offs. A case handed to a real person stays in
   your Case File until you confirm it's done; it's exempt from the
   overdue lock only until its follow-up night.
   ═══════════════════════════════════════════════════════════════════ */
export const HANDOFF_DEFAULT_NIGHTS = 2

/* ═══════════════════════════════════════════════════════════════════
   THE CRITICAL MUTATION PROTOCOL — overdue cases metastasise into Rogues.
   A case left >24h overdue mutates and FEEDS the weekly boss (more HP).
   Penalties cost the city, never the tool: no UI debuffs.
   ═══════════════════════════════════════════════════════════════════ */
export const MUTATION_AGE_MS = 24 * 60 * 60 * 1000 // 24h overdue → mutation
export const MUTATIONS = {
  frost: {
    id: 'frost', rogue: 'The Frost', color: '#7ad7ff', cls: 'mutate-frost',
    debuff: 'feeds the weekly boss',
    taunt: 'You left it to rot — now everything freezes. Tonight, revenge is best served cold.',
  },
  fog: {
    id: 'fog', rogue: 'The Fog', color: '#39ff14', cls: 'mutate-fog',
    debuff: 'feeds the weekly boss',
    taunt: 'What rots when ignored and clouds every thought? This case. Answer it.',
  },
  dread: {
    id: 'dread', rogue: 'Dread', color: '#c9a73a', cls: 'mutate-dread',
    debuff: 'feeds the weekly boss',
    taunt: 'Your procrastination smells of fear. Let me amplify it.',
  },
}
export const MUTATION_IDS = ['frost', 'fog', 'dread']
export const MUTATION_BOSS_HP = 100 // each mutation adds this much to the weekly boss

/* ═══════════════════════════════════════════════════════════════════
   V7 // THE ASHMOOR PARADIGM
   ═══════════════════════════════════════════════════════════════════ */

// ── Tactical navigation tabs (left Mainframe Uplink) ─────────────────
// icon = lucide-react name — every one verified to exist in 0.417.
export const TABS = [
  { id: 'mission', label: 'Mission Control', sub: 'OPS', icon: 'Crosshair' },
  { id: 'goals', label: 'Goals', sub: 'WHY · PLAN · PROGRESS', icon: 'Target' },
  { id: 'lair', label: 'The Lair', sub: 'ARMORY · R&D', icon: 'Mountain' },
  { id: 'archive', label: 'Archive', sub: 'ANALYTICS · JOURNAL', icon: 'Cpu' },
  { id: 'ward', label: 'The Ward', sub: 'ROGUE BOSSES', icon: 'Skull' },
]

// ── Daily Keeper Briefing ────────────────────────────────────────────
export const KEEPER_BRIEF_OPEN = [
  'Good evening, friend. The lair kept your seat warm.',
  'Welcome back, friend. Ashmoor noticed your absence — it always does.',
]

// ── Weekly Rogue Boss Fight ──────────────────────────────────────────
// Damage per completed task, by threat rank (0–3).
export const BOSS_DAMAGE = [10, 20, 35, 50] // LOW, MEDIUM, HIGH, CRITICAL
export const BOSSES = [
  { id: 'weight', name: 'The Weight', maxHp: 1000, color: '#b8341c', tag: 'THE ONE WHO WEARS YOU DOWN' },
  { id: 'entropy', name: 'Entropy', maxHp: 1200, color: '#39ff14', tag: 'THE SLOW UNRAVELLING' },
  { id: 'shadow', name: 'The Shadow', maxHp: 1400, color: '#8a2be2', tag: 'THE VOICE THAT DOUBTS' },
  { id: 'frost', name: 'The Frost', maxHp: 900, color: '#7ad7ff', tag: 'COLD-BLOODED' },
  { id: 'dread', name: 'Dread', maxHp: 1100, color: '#c9a73a', tag: 'EVERY WHAT-IF AT ONCE' },
]
export const BOSS_BUFF_STEP = 0.1 // +10% permanent XP per boss defeated

// ── The Utility Belt — gadget id → isometric PNG asset ───────────────
export const GADGET_ASSETS = {
  grapnel: 'assets/gadgets/grapnel.png',
  star: 'assets/gadgets/star.png',
  smoke: 'assets/gadgets/smoke-pellet.png',
  gel: 'assets/gadgets/explosive-gel.png',
  optics: 'assets/gadgets/optics.png',
  emp: 'assets/gadgets/emp.png',
  cloak: 'assets/gadgets/cloak.png',
  rider: 'assets/gadgets/rider.png',
}

/* ═══════════════════════════════════════════════════════════════════
   V8 // THE DETECTIVE BOARD UPDATE
   ═══════════════════════════════════════════════════════════════════ */

// ── Second Dawn — revive a failed Core Task (Directive 7) ────────────
export const DAWN_REVIVE_COST = 150 // Marks
export const DAWN_SCAR = '#39ff14' // permanent green scar

// ── the Workshop R&D — 24h research projects (Directive 8) ─────────────
export const RESEARCH_HOURS = 24
export const RESEARCH_PROJECTS = [
  { id: 'track-storm', kind: 'TRACK', cost: 300, name: 'Lair Storm Mix', desc: 'Unlock a heavier thunder soundscape.' },
  { id: 'track-piano', kind: 'TRACK', cost: 300, name: 'Night Nocturne', desc: 'Unlock a warm piano layer for Day Self.' },
  { id: 'theme-amber', kind: 'THEME', cost: 500, name: 'Amber HUD Skin', desc: 'Unlock a deep-gold accent theme.' },
  { id: 'buff-xp', kind: 'BUFF', cost: 800, name: 'Workshop Grant', desc: 'Permanent +5% XP on every case.' },
]

// ── Journal (Directive 6) ──────────────────────────────────────
export const JOURNAL_KINDS = {
  thought: { label: 'INTERCEPT', color: '#9c5248' },
  interrogation: { label: 'DEBRIEF', color: '#D62516' },
}

// ── the Debrief (Directive 10) ──────────────────────────────
export const INTERROGATION_HOUR = 23 // 23:30
export const INTERROGATION_MIN = 30
export const INTERROGATION_PENALTY_RELIEF = 0.5 // writing halves Entropy

// ── Detective Board node types (Directive 2) ─────────────────────────
export const NODE = { CATEGORY: 'category', CORE: 'core', SUB: 'sub' }
// fixed starting anchor positions for the 6 category nodes (% of canvas)
export const CATEGORY_ANCHORS = {
  body: { x: 10, y: 12 },
  mind: { x: 40, y: 8 },
  wealth: { x: 72, y: 14 },
  allies: { x: 14, y: 70 },
  soul: { x: 44, y: 78 },
  project: { x: 78, y: 66 },
}

/* ═══════════════════════════════════════════════════════════════════
   V9 // THE CRITICAL INTERROGATION PROTOCOL
   ═══════════════════════════════════════════════════════════════════ */

// ── Utility Belt drag-tools ──────────────────────────────────────────
export const GADGET_TOOLS = {
  star: { verb: 'SLICE', target: 'pending low-threat case → instant COMPLETE', color: '#D62516' },
  smoke: { verb: 'VANISH', target: 'a FAILED case → forgive, reset to PENDING', color: '#9c5248' },
}

// ── Entropy — commitments left untouched past their window ─────────
// A Dispatch slot from last night that still holds an open case at
// rollover costs this toll. It never touches a completion.
export const ENTROPY_TOLL_XP = 8

// ── the Keeper comms — one channel for everything the OS says ─────────────
// Unsolicited alerts (anything you didn't just cause) are capped per night.
export const ALERT_CAP_PER_NIGHT = 6
export const TOAST_MS = 4500

// ── Command Console field manual (field manual)
export const CONSOLE_TIPS = [
  ['#body #mind #wealth #allies #soul #machine', 'file the case under a sector'],
  ['!low !medium !high !critical', 'set the threat level'],
  ['tonight · tomorrow', 'schedule the night it belongs to'],
  ['daily · weekly · every mon wed fri', 'make it a patrol route'],
  ['!prep', 'require 15 minutes of Prep Time (abandoning it after costs ×10)'],
  ['T over a case', 'drop it into the next free slot tonight'],
  ['Ctrl/Cmd + Shift + B', 'swap the Day Self and the Mask'],
  ['Goals tab', 'set a goal with an if-then plan, track milestones, and turn the next step into a task'],
  ['Second Dawn (The Lair)', 'revive a failed case for 150 MK; the green scar stays'],
]

// ── Goal layer ───────────────────────────────────────────────────────
export const GOAL_CAP = 3
export const GOAL_LINK_XP_MULT = 1.25
export const MILESTONE_BONUS_XP = 40
export const WEEK_MET_BONUS_XP = 30
export const GOAL_DONE_XP = 150
export const GOAL_DONE_COINS = 20
export const GOAL_DONE_MIN_NIGHTS = 7
export const GOAL_DONE_MIN_TASK_MILESTONES = 2
export const PACE_SLACK = 0.10
export const CAPACITY_WINDOW = 14
export const CAPACITY_MIN_NIGHTS = 7
export const OVERLOAD_RATIO = 1.2
export const OVERLOAD_FLOOR = 3
export const MAX_MILESTONES_PER_WEEK = 7
export const ONGOING_HEADROOM = 2
export const PER_WEEK_MIN = 1
export const PER_WEEK_MAX = 14
export const GOAL_KINDS = ['finish', 'ongoing']

// ── Alter ego (rebrand) — the identity the user is training to become ─
export const EMBLEMS = ['lantern', 'keystone', 'compass', 'owl', 'crescent', 'feather']
export const ACCENTS = ['#D73423', '#3fb8c9', '#d9a441', '#8bc34a', '#b388ff']
export const IDENTITY_NAME_MIN = 2
export const IDENTITY_NAME_MAX = 24

/* ═══════════════════════════════════════════════════════════════════
   THE COACH (Voss) — when he checks in, and what a broken promise costs.
   ═══════════════════════════════════════════════════════════════════ */
export const COACH_MAX_PER_DAY = 3 // unprompted check-ins per local day
export const COACH_GAP_MS = 90 * 60_000 // at least 90 minutes apart
export const COACH_START_HOUR = 8 // quiet before 08:00…
export const COACH_END_HOUR = 23 // …and from 23:00
export const COACH_IDLE_MS = 4 * 3_600_000 // no completion for 4 hours
export const PROMISE_BROKEN_XP = 30 // charged once per broken promise
export const PROVE_IT_ODDS = 0.25 // "Already done" → "Prove it."
export const PROMISE_GRACE_MS = 5 * 60_000 // "starting now" grace after the focus session
