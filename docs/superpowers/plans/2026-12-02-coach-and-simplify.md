# The Coach, a simpler app, and a design pass: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cut Vigil to three tabs, make one brutal Coach (Voss) the app's only voice with pop-up check-ins that demand an answer, and restyle the whole app.

**Architecture:** Coach decisions are pure functions in `src/lib/coach.js` (what to check in about, how promises are judged), driven by thin store actions and a 60-second tick in `App.jsx`. Retired features are removed from the screen and switched off in the store; their saved fields stay, and a pure `retireFeatures` step in save normalisation neutralises any live state from old saves. The Today screen reads from pure selectors in `src/lib/today.js`.

**Tech Stack:** React 18, Vite 5, Zustand 4 (persist), Tailwind 3, Framer Motion, lucide-react, Vitest + jsdom. Art: Higgsfield `gpt_image_2_6` + sharp (scratchpad `imgtools`) for WebP.

**Spec:** `docs/superpowers/specs/2026-12-02-coach-and-simplify-design.md`

## Global Constraints

- Brutal is the only Coach setting. No intensity setting anywhere.
- Coach name "Voss", label `VOSS`. Original character; must not resemble or quote Fletcher (Whiplash) or Terry Jeffords (Brooklyn Nine-Nine).
- Insults target effort only: never slurs, looks, body, race, gender, sexuality, religion, family, death, self-harm, "worthless", "kill", "die".
- At most 3 unprompted check-ins per local day, at least 90 minutes apart, only 08:00–23:00 local.
- `PROMISE_BROKEN_XP = 30`, charged once per promise, on top of existing penalties.
- "I'm not okay today" silences check-ins and the reckoning for the day only; rollover penalties and streak still apply; earlier promises still judged.
- Reckoning refunds half of today's failure XP (`INTERROGATION_PENALTY_RELIEF = 0.5`), as XP.
- Old saves must load and export with all their fields intact. No stored field is deleted.
- Tabs: `today`, `goals`, `you`. Phone width 375px, no horizontal scroll, 44px minimum touch targets.
- Coach portraits: `public/assets/coach/{neutral,contempt,fury,nod,quiet}.webp`, ~512px square. Art budget cap 15 credits.
- Branding guard (`src/branding.test.js`) stays green; "NightMan" is allowed.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A check-in comes due while the focus timer runs, or while the goal wizard or identity modal is open: it must wait, not stack on top. (Task 3 test: `pickCheckin` returns null while `st.focus` is set; Task 7: sheet defers while `wizard` or `identityOpen`.)
2. The check-in's task is completed or deleted while the sheet is open: answering must not crash or score a ghost. (Task 4 test: `coachAnswer` on a missing/done task returns `{ ok: false }` and clears the check-in.)
3. The app stays open across the day boundary: the daily count and silence reset for the new day. (Task 3 test: count from yesterday does not block today.)
4. A "slacking" promise falls due while the app is closed: judged broken on the first tick after reopening, charged once. (Task 4 test.)
5. Routines (recurring tasks) never count as overdue, and "Later" on a routine does not break its recurrence. (Task 3 test for overdue; Task 8 test for `deferTask` on a routine.)

---

### Task 1: Point everything at the renamed repo

**Files:**
- Modify: `package.json` (add `homepage`)
- Modify: `README.md` (any repo links)
- Modify: `src/branding.test.js` (only if "nightman" trips a term; it should not)

- [ ] **Step 1:** Run `git remote set-url origin https://github.com/rajatmitra97/NightMan.git`, then `git remote -v`. Expected: both lines show `NightMan.git`.
- [ ] **Step 2:** Set `"homepage": "https://rajatmitra97.github.io/NightMan/"` in `package.json`; update any `WayneEnterprise` link in `README.md` to `NightMan`.
- [ ] **Step 3:** Run `npx vitest run src/branding.test.js`. Expected: PASS.
- [ ] **Step 4:** Commit `chore: point repo links at NightMan`.

---

### Task 2: Retire old features in the store

Switches off scoring from features leaving the screen, stops locking overdue tasks, moves the reckoning reward to XP, and absorbs the Wiretap backlog.

**Files:**
- Create: `src/lib/retire.js`
- Modify: `src/lib/saveFile.js` (call `retireFeatures` inside `normalizeState`, after `migrateLegacyIds`)
- Modify: `src/store.js` (`rolloverCheck`, `submitInterrogation`, new `absorbWiretap`, persist `version: 5`, `initialData().version: 6`)
- Test: `src/lib/retire.test.js`, `src/store.retire.test.js`

**Interfaces:**
- Produces: `retireFeatures(state: object) => object` (pure, idempotent): for each task with `locked: true` sets `penalized: true` and `locked: false`; sets `signal: null`; sets `wager: null`; leaves `schedule`, `wiretap`, `gadgets`, `boss`, `coins` untouched.
- Produces: store action `absorbWiretap() => number` (count converted): each `wiretap` item becomes a task via `addTask({ title: item.text, sector: 'mind', threat: 'MEDIUM' })`, then `wiretap: []`.
- Produces: rollover sets `coach.missDay = today` when `failed > 0` (field defined in Task 4; until then guard with `st.coach?.`).

- [ ] **Step 1: Write failing tests** in `src/lib/retire.test.js`:
  - `unlocks locked tasks and marks them penalized`: input task `{ id:'a', locked:true, lockedAt:1 }` → output `{ locked:false, penalized:true }`.
  - `clears a lit signal and a pending wager`: `signal:{taskId:'a',date:'2026-01-01'}`, `wager:{state:'offered'}` → both `null`.
  - `is idempotent`: `retireFeatures(retireFeatures(s))` deep-equals `retireFeatures(s)`.
  - `keeps retired fields`: `schedule`, `gadgets`, `boss`, `coins` pass through unchanged.
- [ ] **Step 2:** Write failing tests in `src/store.retire.test.js`:
  - `rollover penalizes an overdue one-off once and keeps it open`: task created two nights ago, pending → after `rolloverCheck()` it is still in `tasks`, `penalized: true`, `locked` falsy, sector XP dropped by `THREAT[threat].penalty`; set `lastSeen` back one night and roll again → XP unchanged the second time.
  - `rollover charges no entropy toll for booked slots`: `schedule: { '<lastNightWd>:1200': id }` with the task open → no XP beyond the overdue penalty, no `ENTROPY` toast.
  - `rollover never offers a wager`: `streak: 10` and a failure → `wager` stays `null`.
  - `reckoning refunds half of today's failure XP as XP`: after a rollover that cost X XP in sector s, `submitInterrogation('why', 1)` → sector s XP rises by `Math.round(X * 0.5)`; `coins` unchanged.
  - `absorbWiretap turns intel into today tasks`: `wiretap:[{id:'w',text:'Call bank',at:1}]` → returns 1, a task titled `Call bank` exists, `wiretap` is `[]`.
- [ ] **Step 3:** Run `npx vitest run src/lib/retire.test.js src/store.retire.test.js`. Expected: FAIL.
- [ ] **Step 4:** Implement. In `rolloverCheck`: the one-off overdue branch condition uses `!t.penalized && !t.locked` and pushes `{ ...t, penalized: true }` (no `locked`/`lockedAt`); delete the Ledger (signal), Entropy-toll and Wager blocks and their toasts (keep the `schedule` sweep of dead ids); remove the wager offer. `submitInterrogation(text, failCount)`: compute today's failure XP per sector from the rollover (record it as `lastFailXp: { date, bySector }` during rollover) and refund `Math.round(xp * INTERROGATION_PENALTY_RELIEF)` per sector via `applyXp`. Bump versions. Wire `retireFeatures` into `normalizeState`.
- [ ] **Step 5:** Run `npx vitest run`. Expected: all pass (update any old test that asserted locking, the Ledger, Entropy toll or the Wager; delete those assertions, they describe retired behaviour).
- [ ] **Step 6:** Commit `feat(simplify): retire locks, beacon, wager and entropy scoring`.

---

### Task 3: The Coach's decisions (pure)

**Files:**
- Create: `src/lib/coach.js`
- Modify: `src/constants.js` (Coach constants)
- Test: `src/lib/coach.test.js`

**Interfaces:**
- Produces constants: `COACH_MAX_PER_DAY = 3`, `COACH_GAP_MS = 90 * 60_000`, `COACH_START_HOUR = 8`, `COACH_END_HOUR = 23`, `COACH_IDLE_MS = 4 * 3_600_000`, `PROMISE_BROKEN_XP = 30`, `PROVE_IT_ODDS = 0.25`.
- Produces: `pickCheckin(st, now: number, today: string) => { trigger: 'promise'|'return'|'overdue'|'idle', taskId: string, promiseId?: string } | null`.
  Order: an open `slacking` promise whose `dueAt <= now` (trigger `promise`, ignores cap and gap); then, only if `count < 3` for `today`, `now - lastAt >= COACH_GAP_MS`, local hour in [8, 23), not silenced today, no `st.focus`: `return` (when `coach.missDay === today` and `coach.returnShown !== today`), `overdue` (one-off, not backlog, not done, `(scheduledFor || createdDate) < today`), `idle` (pending today tasks exist and `now - max(last completion closedAt, today 08:00) >= COACH_IDLE_MS`). Task for `return`/`idle`: `sortByThreat` of pending today tasks, first. Task for `overdue`: `sortByThreat` of overdue tasks, first. No pending task → `null`.
- Produces: `judgePromises(st, now: number, today: string, { nightEnded = false } = {}) => { broken: Promise[], kept: Promise[] }` where a promise is `{ id, kind: 'starting'|'slacking'|'moreImportant', taskId, title, madeDay, madeAt, dueAt, status: 'open'|'kept'|'broken' }`. Rules: task done (absent from `tasks` and present in `closedTasks` as done, or `done: true`) → kept. `starting`: broken if `st.focus` is null and `now >= dueAt` and task not done (dueAt = madeAt + focus duration + 5 min). `slacking`: broken if `now >= dueAt` and not done. `moreImportant`: judged only when `nightEnded`; broken if not done.
- Produces: `fillLine(line: string, vars: object) => string` replacing `{task}`, `{hours}`, `{promise}`.

- [ ] **Step 1: Write failing tests** in `src/lib/coach.test.js` (build `st` with `initialData()` plus a `coach` object `{ day, count, lastAt, silencedDay, missDay, returnShown, promises: [], fury: null }`; `now` at local 15:00 today):
  - `returns null with no pending tasks`.
  - `overdue picks the most urgent overdue one-off` (a HIGH and a LOW overdue → HIGH).
  - `overdue ignores routines` (a daily recurring task created 3 nights ago → `null`).
  - `respects the daily cap of 3` (`coach: { day: today, count: 3 }` → `null`).
  - `a cap from yesterday does not block today` (`day: yesterday, count: 3` → not null).
  - `respects the 90-minute gap` (`lastAt = now - 89 min` → null; `now - 91 min` → not null).
  - `stays quiet before 08:00 and from 23:00` (now at 07:59 → null; 23:00 → null).
  - `stays quiet while silenced today`.
  - `stays quiet during a focus session` (`st.focus` set → null for every trigger including `promise`).
  - `return beats overdue` (`missDay: today` and an overdue task → trigger `return`).
  - `idle fires after 4 hours without a completion`.
  - `a due slacking promise fires even at the cap` (count 3, promise `dueAt <= now` → trigger `promise`).
  - `judgePromises`: `starting` kept when task done; `starting` broken when focus null past dueAt; `slacking` due while app closed → broken; `moreImportant` untouched until `nightEnded: true`, then broken if task not done.
  - `fillLine replaces placeholders`.
- [ ] **Step 2:** Run `npx vitest run src/lib/coach.test.js`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `src/lib/coach.js` and the constants. Use `sortByThreat` from `store.js` only if it does not create a circular import; otherwise move `sortByThreat` to `src/lib/tasks.js` and re-export it from `store.js`.
- [ ] **Step 4:** Run `npx vitest run src/lib/coach.test.js`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(coach): check-in and promise rules`.

---

### Task 4: The Coach in the store

**Files:**
- Modify: `src/store.js`
- Modify: `src/lib/saveFile.js` (validate/default `coach`)
- Test: `src/store.coach.test.js`

**Interfaces:**
- Consumes: Task 3's `pickCheckin`, `judgePromises`, constants.
- Produces persisted state `coach: { day: null, count: 0, lastAt: 0, silencedDay: null, missDay: null, returnShown: null, promises: [], fury: null }` (in `initialData`; `normalizeState` fills it for old saves; promises capped at 30, newest first).
- Produces non-persisted `coachCheckin: { trigger, taskId, promiseId?, fury: { kind, title } | null, at } | null`.
- Produces actions:
  - `coachTick(now = Date.now()) => void`: judges promises (charges `PROMISE_BROKEN_XP` to the task's sector for each newly broken one, marks status, sets `coach.fury` to the latest broken `{ kind, title }`); then if no `coachCheckin` is open, calls `pickCheckin`; if it returns one, opens it with `fury: coach.fury`, clears `coach.fury`, and for non-`promise` triggers increments `count` (resetting when `day !== today`), sets `lastAt = now`, and for `return` sets `returnShown = today`. If `document.hidden` and permission granted, sends a Notification `VOSS` with the opening line (Task 5 lines).
  - `coachAnswer(kind: 'starting'|'done'|'slacking'|'moreImportant', payload?) => { ok: boolean, proveIt?: boolean }`: no-op `{ ok:false }` (and closes the check-in) when the task is missing or done. `starting`: `startFocus(taskId)`, adds a `starting` promise. `done`: `completeTask(taskId)`; returns `proveIt: Math.random() < PROVE_IT_ODDS`. `slacking`: `payload.dueAt` required; adds a `slacking` promise. `moreImportant`: `payload.taskId` (another pending task) or `payload.text` (journal entry via `addJournal(text, 'coach')`); with `taskId` adds a `moreImportant` promise on that task. Every answer except `done`-with-proveIt closes `coachCheckin`.
  - `coachProve(text: string) => void`: `addJournal(text, 'coach')`, closes the check-in.
  - `coachSilence() => void`: `coach.silencedDay = todayKey()`, closes the check-in.
  - `breakFocus` additionally marks an open `starting` promise for that task broken immediately (charged once via the same path).
  - `rolloverCheck` calls `judgePromises(..., { nightEnded: true })` for the night that ended and charges broken ones, before computing the streak.

- [ ] **Step 1: Write failing tests** in `src/store.coach.test.js`:
  - `tick opens a check-in for an overdue task and counts it` (count 1, lastAt = now).
  - `tick does not open a second check-in while one is open`.
  - `answer on a missing task returns ok:false and closes the check-in`.
  - `starting starts focus and records a promise`; then `breakFocus()` → promise `broken`, sector XP dropped by `FOCUS_BREAK_XP_PENALTY + PROMISE_BROKEN_XP`, next check-in carries `fury.kind === 'starting'`.
  - `a broken promise is charged once` (two ticks after due → XP drops by 30 only once).
  - `slacking promise due while closed is broken on the first tick` (set `dueAt` in the past, tick → broken, charged, and the promise check-in opens with `trigger: 'promise'` only if the task is still pending).
  - `done completes the task`; `with Math.random mocked to 0.1 it returns proveIt:true and keeps the check-in open until coachProve`.
  - `moreImportant with text files a journal entry`; `with taskId records a promise judged at rollover` (task left undone → rollover charges 30 XP).
  - `silence stops check-ins today but rollover still penalizes`.
  - `old save without coach loads with the default coach`.
- [ ] **Step 2:** Run `npx vitest run src/store.coach.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement the state, actions and hooks above.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all pass.
- [ ] **Step 5:** Commit `feat(coach): store state, answers and promises`.

---

### Task 5: Voss's lines, and the one voice

**Files:**
- Create: `src/coachLines.js` (kept out of `constants.js` to keep that file focused; the spec's `COACH` block lives here)
- Modify: `src/store.js` (every remaining `pushToast` label except `UPGRADE ACQUIRED` becomes `VOSS`; `KEEPER.*` picks become `COACH.toast.*`)
- Modify: `src/constants.js` (delete `KEEPER`, `KEEPER_BRIEF_OPEN`, `SHADOW_*` once unused)
- Test: `src/coachLines.test.js`

**Interfaces:**
- Produces: `COACH = { checkin: { overdue, return, idle, promise, promiseBroken: { starting, slacking, moreImportant } }, reply: { starting, done, proveIt, slacking, slackingWhen, moreImportant, notOkay }, reckoning: { fury, contempt }, toast: { done, fail, critical, focusDone, focusBroke, notify, generic } }` — arrays of strings. Minimums: 8 per `checkin.*` array and per `promiseBroken.*`, 4 per `reply.*`, 4 per `reckoning.*`, 4 per `toast.*`.
- Produces: `allCoachLines() => string[]` (flattened, for tests).

- [ ] **Step 1: Write failing tests** in `src/coachLines.test.js`:
  - `meets the minimum line counts` (per the numbers above).
  - `no line attacks identity or mentions harm`: every line (lowercased, whole-word) contains none of: `worthless, kill, die, dead, death, suicide, ugly, fat, stupid, retard, idiot, moron, gay, bitch, slut, whore, mother, father, mom, dad, race, god`, nor any slur (keep the list in the test file).
  - `no reference-character names or catchphrases`: none of `fletcher, whiplash, terry, jeffords, yogurt, not quite my tempo, good job, brooklyn`.
  - `replies to notOkay contain no insult` (none of `pathetic, soft, lazy, weak, excuses`).
  - `placeholders are only {task}, {hours}, {promise}`.
- [ ] **Step 2:** Run `npx vitest run src/coachLines.test.js`. Expected: FAIL.
- [ ] **Step 3:** Write the lines. Register: short, contemptuous, specific to the action ("{task}. Overdue. Pathetic. Well?", "You said you'd start {promise}. You didn't. Soft."). `reply.notOkay` is plain ("Fine. Tomorrow."). Rewire store toasts.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all pass, branding test included.
- [ ] **Step 5:** Commit `feat(coach): Voss's lines become the app's one voice`.

---

### Task 6: Voss's portraits

**Files:**
- Create: `public/assets/coach/{neutral,contempt,fury,nod,quiet}.webp`
- Create (ignored): `art-source/vigil/coach/*.png` (already covered by `.gitignore` `art-source/vigil/`)
- Modify: `public/assets/README.txt` (list the coach art)

- [ ] **Step 1:** Check balance and estimate with the Higgsfield tools (`balance`, `estimate_image_cost` for `gpt_image_2_6`, square). Expected: 5 images within 15 credits.
- [ ] **Step 2:** Generate one `neutral` draft. Prompt core: "photo-realistic head-and-shoulders portrait, original fictional drill coach in his 50s, shaved head, grey stubble, black training jacket, hard flat stare at camera, dark near-black background, dark red rim light, cinematic, square". No celebrity likeness, no text.
- [ ] **Step 3: Stop and show the user the draft.** Wait for approval or a re-roll note.
- [ ] **Step 4:** Generate `contempt` (sneer, slight head tilt), `fury` (shouting), `nod` (arms crossed, grudging approval, no smile), `quiet` (looking away, softer light) using the approved `neutral` as the reference image.
- [ ] **Step 5:** Convert each to 512px WebP (quality ~82) with sharp; save originals under `art-source/vigil/coach/`. Check all five on one contact sheet for same face, same framing.
- [ ] **Step 6:** Run `npx vitest run src/branding.test.js`. Expected: PASS.
- [ ] **Step 7:** Commit `feat(coach): Voss portraits`.

---

### Task 7: The Coach on screen

**Files:**
- Create: `src/components/coach/CoachPortrait.jsx`, `CoachSheet.jsx`, `CoachToaster.jsx`, `CoachReckoning.jsx`
- Modify: `src/App.jsx` (mount them; 60-second `coachTick` interval plus a `visibilitychange` tick)
- Delete: `src/components/KeeperToaster.jsx`, `DailyBriefing.jsx`, `WardDebrief.jsx` (and their imports)

**Interfaces:**
- Consumes: Task 4 actions and `coachCheckin`; Task 5 `COACH`, `fillLine`; Task 6 art.
- Produces: `<CoachPortrait mood="neutral|contempt|fury|nod|quiet" size={number} />` (falls back to a dark square with "V" if the image fails).
- `CoachSheet` (approved mockup B): bottom sheet, z above everything except the identity modal; scrim; no close on outside click or Esc. Opening mood: `fury` if `coachCheckin.fury`, else `contempt` for `overdue`/`return`/`promise`, `neutral` for `idle`. Opening line from `COACH.checkin[trigger]` (or `promiseBroken[fury.kind]`), filled with `{task}`, `{hours}`, `{promise}`. Four 2x2 answer buttons + small "I'm not okay today" link. Follow-up stages inside the sheet: `slacking` → reply line + three chips (in 30 min, in 1 hour, tonight 20:00) → `coachAnswer('slacking', { dueAt })`; `moreImportant` → list of other pending tasks + "something not in here" one-line input → `coachAnswer('moreImportant', { taskId } | { text })`; `done` with `proveIt` → "Prove it." + one-line input → `coachProve`. Each reply shows the matching mood (table in spec) for ~1.2s before closing. Defers (renders nothing) while `wizard` or `identityOpen` is set.
- `CoachToaster`: replaces KeeperToaster with the same queue behaviour; small `CoachPortrait` (`nod` for `gold` tone, `contempt` otherwise) instead of the icon.
- `CoachReckoning`: replaces WardDebrief with the same timing logic moved from `App.jsx`, skipped when `coach.silencedDay === today`; mood `fury` if any promise broken today else `contempt`; line from `COACH.reckoning`; same text box → `submitInterrogation`.

- [ ] **Step 1:** Build the four components and mount them; remove the three old ones.
- [ ] **Step 2:** Run `npx vitest run` and `npm run build`. Expected: all pass, build succeeds.
- [ ] **Step 3:** In the browser (dev server), force a check-in from the console with `useStore.getState().coachTick()` after creating an overdue task (or set a task's `createdDate` back a day). Walk each answer once, a toast, and the reckoning (set `lastInterrogation` to yesterday with a failure today and the clock past 23:30, or call the component's check). Expected: each path shows the right face and line and closes cleanly; 375px width fits.
- [ ] **Step 4:** Commit `feat(coach): check-in sheet, toasts and reckoning`.

---

### Task 8: Three tabs and the Today screen

**Files:**
- Create: `src/lib/today.js`, `src/components/shell/TopNav.jsx`, `src/components/shell/BottomNav.jsx`, `src/components/today/TodayTab.jsx`, `NextMove.jsx`, `TaskRow.jsx`, `AddBar.jsx`, `LaterSection.jsx`, `src/components/you/YouTab.jsx`, `src/components/you/Settings.jsx`
- Modify: `src/constants.js` (`TABS`), `src/store.js` (`setTab` normalises; new `deferTask`; call `absorbWiretap` once on mount from `App.jsx`), `src/App.jsx` (new shell), `src/lib/saveFile.js` (map stored `activeTab`)
- Delete: `IntroSequence, Sidebar, ContextPanel, CommandConsole, Wiretap, DispatchGrid, UtilityBelt, Armory, Workshop, RogueBossFight, ShadowPanel, WardWing, WagerPanel, Beacon, MaskToggle, AlibiModal, CaseFile, TaskItem, FocusLauncher, Metrics, BackupPanel` components (move BackupPanel's export/import/reset and the night-boundary and notification controls into `Settings.jsx`), their imports, the mask hotkey and glitch, `ambientAudio` usage, and any tests that only covered them
- Test: `src/lib/today.test.js`, `src/store.tabs.test.js`

**Interfaces:**
- Produces: `TABS = [{ id: 'today', label: 'Today' }, { id: 'goals', label: 'Goals' }, { id: 'you', label: 'You' }]`; `normalizeTab(id) => 'today'|'goals'|'you'`: `today|goals|you` pass through; `mission`→`today`; `board`→`goals`; `lair|archive|ward`→`you`; anything else → `today`.
- Produces: `selectNextMove(st, today) => task | null` (overdue first, then `sortByThreat` of today's pending); `selectToday(st, today) => { pending: task[], done: task[] }` (excludes backlog and future-scheduled; done = completed today from `closedTasks` plus done routines); `selectLater(st, today) => task[]` (backlog + `scheduledFor > today`, soonest first).
- Produces: store `deferTask(id) => void`: one-off → `scheduledFor = shiftKey(today, 1)`, clears `penalized`; routine → no change to recurrence, only hidden from Next move today via `skippedOn: today`.
- `AddBar`: one text input; on Enter runs `parseIntel(raw, activeGoals(st))` and `addTask` with the parsed fields exactly as CommandConsole did (copy its mapping); "?" shows the token hint (`#sector !threat tomorrow daily every mon wed @goal`); Cmd/Ctrl+K focuses it.
- `TaskRow`: one line (title, goal name, due/overdue tag); tap expands inline to edit title, delete, start focus.
- Today layout (approved mockup A): Next move card (Start now → `startFocus`, Done → `completeTask`, Later → `deferTask`), GoalsStrip, today's list (pending then done, "N of M done"), AddBar, collapsed Later section.
- You tab: `AlterEgoCard`, smaller `HeroPanel`, `Sectors`, a Stats section (`Analytics` + `LongWatchHeatmap`), `Journal`, `Settings`.
- Nav: `TopNav` (emblem left, three pill tabs) at md and up; `BottomNav` fixed bottom on phones.

- [ ] **Step 1: Write failing tests** in `src/lib/today.test.js`:
  - `next move prefers an overdue task over a higher-threat today task`.
  - `today excludes backlog and future-scheduled tasks`; `later lists them soonest first`.
  - `done includes tasks completed today`.
- [ ] **Step 2:** Write failing tests in `src/store.tabs.test.js`:
  - `normalizeTab maps old tabs` (`mission`→`today`, `board`→`goals`, `lair`→`you`, `archive`→`you`, `ward`→`you`, `nope`→`today`).
  - `an old save on the archive tab opens on You` (through `normalizeState`).
  - `deferTask moves a one-off to tomorrow and clears penalized`; `deferTask on a routine keeps its recurrence`.
- [ ] **Step 3:** Run them. Expected: FAIL.
- [ ] **Step 4:** Implement selectors, store changes, components, the new `App.jsx` shell, and the deletions.
- [ ] **Step 5:** Run `npx vitest run` and `npm run build`. Expected: all pass; build succeeds with no missing imports.
- [ ] **Step 6:** Commit `feat(simplify): three tabs and the Today screen`.

---

### Task 9: Design pass

**Files:**
- Modify: `tailwind.config.js`, `src/index.css`, `index.html` (Google Fonts: Inter 400/500/600/700; keep Chakra Petch for headings), and every remaining component's classes (`GoalsTab`, `GoalCard`, `GoalWizard`, `GoalPicker`, `GoalsStrip`, `HeroPanel`, `Sectors`, `Analytics`, `LongWatchHeatmap`, `Journal`, `IdentityModal`, `DeepWatch`, `Panel`, `TopBar` if kept, `Emblem`, plus Tasks 7–8 components)

**Interfaces:**
- Produces tokens (replace the old palette; keep token names used by remaining components or rename consistently): `bg #0b0707`, `card #160d0c`, `card-raised #1f1312`, `line #2e1a18`, `text #f3e7e4`, `text-muted #a88c87`, `accent #e0412f`, `accent-hover #f05a45`, `danger #d62516`, `success #6fbf73`. Fonts: `sans: Inter`, `display: Chakra Petch` (headings and big numbers only). Radius 12–16px on cards; body 15–16px; no uppercase tracking on body text.
- Remove: scanlines, CRT, `animate-fear-toxin`, neon glows (keep one glow on `CoachSheet`), `hud-corners`, `glass` blur stacks, the Day Self palette.

- [ ] **Step 1:** Replace tokens and fonts; delete dead keyframes and CSS utilities.
- [ ] **Step 2:** Restyle each component to the tokens (cards, spacing 16px+, 44px touch targets, motion 150–250ms fades/slides only).
- [ ] **Step 3:** Run `npx vitest run` and `npm run build`. Expected: all pass.
- [ ] **Step 4:** Browser check at 1280px and 375px on Today, Goals, You, the goal wizard, the identity modal, a check-in, focus mode. Expected: no horizontal scroll, readable contrast, nothing clipped.
- [ ] **Step 5:** Commit `feat(design): calmer type, colour and spacing`.

---

### Task 10: Whole-app verification

- [ ] **Step 1:** Run `npx vitest run` and `npm run build`. Expected: all pass.
- [ ] **Step 2:** Load a real old save (a `wayneOSv3` key with intel, a boss, a wager, slots, gadgets, a locked task) in the browser. Expected: opens on Today with no errors; the locked task shows as overdue and can be completed; intel became tasks; export contains `schedule`, `gadgets`, `boss`, `coins`.
- [ ] **Step 3:** Walk the Review Focus list by hand: check-in during focus waits; complete the task with the sheet open then answer; reload across a faked day change; a past-due slacking promise on reopen; Later on a routine.
- [ ] **Step 4:** Dispatch one fresh whole-branch reviewer on the most capable model; fix what it confirms with failing tests first.
- [ ] **Step 5:** Commit any fixes; push `phase-4-coach` and open a PR stacked on `phase-2-rebrand` (or `main` if #3 and #4 are merged).
