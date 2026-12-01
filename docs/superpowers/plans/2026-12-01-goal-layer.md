# Goal Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add goals (finish-line and ongoing, each set up with WOOP) as the layer every task hangs from. Show their progress and next action on Mission Control, warn about unrealistic loads, and replace the Detective Board without losing data.

**Architecture:**
- All goal maths (progress, pace, next action, realism guard, board migration) lives as pure functions in `src/lib/goals.js`, unit-tested with Vitest.
- The Zustand store (`src/store.js`) gains a persisted `goals` array and goal actions, and hooks rewards into `completeTask`.
- The UI adds a WOOP wizard, a Goals tab (replacing the Detective Board) and a Goals strip on Mission Control. Goal pickers go into the existing intake points.

**Tech Stack:** React 18, Vite 5, Zustand 4 (`persist`), Tailwind 3, Framer Motion 11, lucide-react. New dev dependencies: `vitest`, `jsdom`.

**Spec:** `docs/superpowers/specs/2026-12-01-goal-layer-design.md`

## Global Constraints

- At most **3** active goals (`GOAL_CAP = 3`). Creating a goal while 3 are active saves it as `paused`.
- A goal can't be activated with fewer than 1 if-then plan, or while it has `needsPlan: true`.
- New UI copy is **neutral**: "Goal", "Next action", "If-then plan", "Milestone", "Errand", "On track", "Behind", "Overdue". No new DC names. Obstacle causes are shown by their `ROGUES[k].cause` text, never the villain name.
- Dates are **night keys** from `todayKey()` (`'YYYY-MM-DD'`). A week runs **Monday to Sunday**, keyed by its Monday night key.
- The realism guard **never blocks**. It shows at most once per night, and dismissing it is free.
- Existing penalties are untouched.
- Migration and imports **never pay rewards**, and never lose board titles, sub titles or `done` state.
- Values: `GOAL_LINK_XP_MULT = 1.25` · `MILESTONE_BONUS_XP = 40` · `WEEK_MET_BONUS_XP = 30` · `GOAL_DONE_XP = 150` · `GOAL_DONE_COINS = 20` · `GOAL_DONE_MIN_NIGHTS = 7` · `GOAL_DONE_MIN_TASK_MILESTONES = 2` · `PACE_SLACK = 0.10` · `CAPACITY_WINDOW = 14` · `CAPACITY_MIN_NIGHTS = 7` · `OVERLOAD_RATIO = 1.2` · `OVERLOAD_FLOOR = 3` · `MAX_MILESTONES_PER_WEEK = 7` · `ONGOING_HEADROOM = 2` · `PER_WEEK_MIN = 1` · `PER_WEEK_MAX = 14`.

## Review Focus

1. **A deadline that is today or in the past at creation.** Pace must not divide by zero: `expected` is 1 and the setup check reports "deadline has passed". *(Task 1 and Task 2 tests.)*
2. **Tasks or closed tasks pointing at a goal that no longer exists.** Every lookup treats them as errands and never crashes. *(Task 1 `nextAction` / `ongoingProgress` tests, Task 4 `dropGoal` test.)*
3. **An old save imported through Backup.** It takes the same `normalizeState` path and comes out migrated, identical to a loaded save. *(Task 3 test.)*
4. **A completion at 01:00 on Monday.** It belongs to the previous week (Sunday's night). Weeks are computed from `closedDate` night keys, never from wall-clock time. *(Task 1 `weekKeyOf` test.)*
5. **Untick, then re-tick a milestone; drop below then re-hit a weekly target.** Neither pays twice. *(Task 5 tests.)*

---

### Task 1: Vitest and goal progress maths

**Files:**
- Modify: `package.json` (add `"test": "vitest run"`, devDeps `vitest@^2.1.8`, `jsdom@^25.0.1`)
- Modify: `vite.config.js` (add `test: { environment: 'jsdom' }`)
- Modify: `src/constants.js` (append the goal constants from Global Constraints, plus `GOAL_KINDS = ['finish', 'ongoing']`)
- Create: `src/lib/goals.js`
- Test: `src/lib/goals.test.js`

**Interfaces:**
- Produces, all in `src/lib/goals.js`:
  - `keyToLocalDate(key: string) => Date` (local midnight)
  - `nightsBetween(a: string, b: string) => number` (b − a in whole nights)
  - `weekKeyOf(key: string) => string` (the Monday key of that night's week)
  - `finishProgress(goal, today: string) => { done: number, total: number, fraction: number|null, expected: number, state: 'on_track'|'behind'|'overdue'|'no_milestones' }`
  - `ongoingProgress(goal, closedTasks, today: string) => { thisWeek: number, target: number, consistency: { met: number, of: number } }`
  - `nextAction(goal, tasks, today: string) => { kind: 'task', task } | { kind: 'milestone', milestone } | { kind: 'none' }`
  - `findGoal(goals, id) => goal | null`

- [ ] **Step 1: Install and configure.** Run `npm i -D vitest@^2.1.8 jsdom@^25.0.1`, then add the `test` script and the `test` block in `vite.config.js`.
- [ ] **Step 2: Write the failing tests** in `src/lib/goals.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { weekKeyOf, nightsBetween, finishProgress, ongoingProgress, nextAction } from './goals'

const ms = (n, done = 0) => Array.from({ length: n }, (_, i) => ({ id: 'm' + i, title: 'M' + i, done: i < done }))

describe('weeks', () => {
  it('Monday night belongs to its own week; Sunday to the previous Monday', () => {
    expect(weekKeyOf('2026-11-30')).toBe('2026-11-30') // Mon
    expect(weekKeyOf('2026-12-06')).toBe('2026-11-30') // Sun
    expect(weekKeyOf('2026-11-29')).toBe('2026-11-23') // Sun before
  })
  it('counts nights', () => expect(nightsBetween('2026-11-28', '2026-12-01')).toBe(3))
})

describe('finishProgress', () => {
  const g = { kind: 'finish', createdDate: '2026-11-01', deadline: '2026-11-11', milestones: ms(4, 2) }
  it('on track within 10% slack', () =>
    expect(finishProgress(g, '2026-11-06')).toMatchObject({ done: 2, total: 4, fraction: 0.5, expected: 0.5, state: 'on_track' }))
  it('behind when more than 10% under pace', () =>
    expect(finishProgress(g, '2026-11-08').state).toBe('behind'))
  it('overdue after deadline with open milestones', () =>
    expect(finishProgress(g, '2026-11-12').state).toBe('overdue'))
  it('no_milestones when empty', () =>
    expect(finishProgress({ ...g, milestones: [] }, '2026-11-06')).toMatchObject({ fraction: null, state: 'no_milestones' }))
  it('deadline equal to createdDate does not divide by zero', () =>
    expect(finishProgress({ ...g, deadline: '2026-11-01' }, '2026-11-01').expected).toBe(1))
})

describe('ongoingProgress', () => {
  const g = { id: 'g1', kind: 'ongoing', perWeek: 3, createdDate: '2026-11-02' }
  const c = (date, goalId = 'g1') => ({ goalId, done: true, closedDate: date })
  it('counts linked completions in the current night-week only', () => {
    const closed = [c('2026-11-30'), c('2026-12-01'), c('2026-11-29'), c('2026-12-01', 'other'), { goalId: 'g1', failed: true, closedDate: '2026-12-01' }]
    expect(ongoingProgress(g, closed, '2026-12-01')).toMatchObject({ thisWeek: 2, target: 3 })
  })
  it('consistency covers the last 4 full weeks, or fewer since creation', () => {
    const closed = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-16'].map((d) => c(d))
    expect(ongoingProgress(g, closed, '2026-12-01').consistency).toEqual({ met: 1, of: 4 })
    expect(ongoingProgress({ ...g, createdDate: '2026-11-20' }, closed, '2026-12-01').consistency).toEqual({ met: 1, of: 2 })
  })
})

describe('nextAction', () => {
  const g = { id: 'g1', milestones: [{ id: 'm1', title: 'Buy shoes', done: false }] }
  it('prefers a linked task scheduled tonight, then threat order', () => {
    const tasks = [
      { id: 'a', goalId: 'g1', threat: 'ARKHAM', done: false, status: 'patrol', createdAt: 1 },
      { id: 'b', goalId: 'g1', threat: 'LOW', done: false, status: 'patrol', scheduledFor: '2026-12-01', createdAt: 2 },
    ]
    expect(nextAction(g, tasks, '2026-12-01')).toEqual({ kind: 'task', task: tasks[1] })
  })
  it('falls back to the first open milestone, then none', () => {
    expect(nextAction(g, [], '2026-12-01')).toEqual({ kind: 'milestone', milestone: g.milestones[0] })
    expect(nextAction({ id: 'g1', milestones: [] }, [], '2026-12-01')).toEqual({ kind: 'none' })
  })
  it('ignores tasks of other or missing goals', () =>
    expect(nextAction({ id: 'g1', milestones: [] }, [{ id: 'x', goalId: 'gone', done: false, threat: 'LOW' }], '2026-12-01').kind).toBe('none'))
})
```

- [ ] **Step 3: Run it to verify it fails.** Run `npm test`. Expected: FAIL (module exports missing).
- [ ] **Step 4: Implement the Interfaces functions** in `src/lib/goals.js`.
  - Parse keys as local dates; never `new Date('YYYY-MM-DD')`, which is UTC.
  - `finishProgress`:
    - `expected = clamp((today − created) / max(1, deadline − created), 0, 1)`, and 1 when `deadline <= createdDate`.
    - `state`: `overdue` if `today > deadline` and `done < total`; otherwise `behind` if `fraction < expected − PACE_SLACK`; otherwise `on_track`.
  - `ongoingProgress` consistency: full weeks strictly before the current week, at most 4, and only weeks whose Monday ≥ `weekKeyOf(createdDate)`.
  - `nextAction`:
    - Candidate tasks are those with `goalId === goal.id && !done`.
    - Sort by: `scheduledFor === today` first, then `THREAT_ORDER` index, then `createdAt`.
    - Backlog tasks rank after non-backlog ones.
- [ ] **Step 5: Run the tests and verify they pass.** Run `npm test`. Expected: all PASS.
- [ ] **Step 6: Commit.** `git add package.json package-lock.json vite.config.js src/constants.js src/lib/goals.js src/lib/goals.test.js` then `git commit -m "feat(goals): progress maths + vitest"`.

---

### Task 2: Realism guard maths

**Files:**
- Modify: `src/lib/goals.js`, `src/store.js` (delete the local `dueToday` and import it from `./lib/goals`)
- Test: `src/lib/goals.test.js`

**Interfaces:**
- Consumes: `nightsBetween`, `weekKeyOf` (Task 1)
- Produces:
  - `dueToday(recur, days, weekday) => boolean` (moved verbatim from `store.js`)
  - `capacity(completionLog, firstNight: string, today: string) => number | null`. This is the mean `count` over the up-to-14 nights before `today`, from `firstNight` onward, with missing nights counted as 0. It returns `null` when there are fewer than `CAPACITY_MIN_NIGHTS` such nights.
  - `tonightLoad(tasks, today: string, weekday: number) => Task[]`
  - `overload(load: number, cap: number|null) => boolean`. This is `cap !== null && load > Math.max(OVERLOAD_FLOOR, OVERLOAD_RATIO * cap)`.
  - `finishSetupIssue({ deadline, milestones }, today) => null | { kind: 'past' } | { kind: 'too_dense', suggest: string }`. `suggest` is the earliest night key where the density is ≤ 7 milestones per week.
  - `ongoingTargetHint(perWeek, sector, closedTasks, firstNight, today) => null | { suggest: number }`

- [ ] **Step 1: Write the failing tests** (append):

```js
import { capacity, tonightLoad, overload, finishSetupIssue, ongoingTargetHint } from './goals'

describe('capacity', () => {
  const log = [{ date: '2026-11-25', count: 4 }, { date: '2026-11-30', count: 2 }, { date: '2026-12-01', count: 9 }]
  it('null with < 7 prior nights', () => expect(capacity(log, '2026-11-26', '2026-12-01')).toBeNull())
  it('means prior nights incl. zero nights, excludes tonight', () =>
    expect(capacity(log, '2026-11-24', '2026-12-01')).toBeCloseTo(6 / 7))
})
describe('tonightLoad', () => {
  const T = '2026-12-01' // Tuesday → weekday 2
  it('counts committed one-offs due by tonight and routines due and not done', () => {
    const tasks = [
      { id: 1, recur: 'NONE', status: 'patrol', done: false },
      { id: 2, recur: 'NONE', status: 'patrol', done: false, scheduledFor: '2026-12-02' },
      { id: 3, recur: 'NONE', status: 'backlog', done: false },
      { id: 4, recur: 'DAILY', status: 'patrol', done: false },
      { id: 5, recur: 'DAILY', status: 'patrol', done: true, lastDoneDate: T },
      { id: 6, recur: 'CUSTOM', days: [1], status: 'patrol', done: false },
      { id: 7, recur: 'NONE', status: 'patrol', done: false, assignedTo: 'Sam' },
    ]
    expect(tonightLoad(tasks, T, 2).map((t) => t.id)).toEqual([1, 4])
  })
  it('overload uses floor 3 and ratio 1.2', () => {
    expect(overload(4, null)).toBe(false)
    expect(overload(3, 1)).toBe(false)
    expect(overload(4, 1)).toBe(true)
    expect(overload(6, 5)).toBe(false)
    expect(overload(7, 5)).toBe(true)
  })
})
describe('setup checks', () => {
  it('flags a past deadline', () => expect(finishSetupIssue({ deadline: '2026-11-30', milestones: [] }, '2026-12-01')).toEqual({ kind: 'past' }))
  it('flags > 7 milestones per week and suggests a date', () => {
    const m = Array.from({ length: 15 }, (_, i) => ({ id: i, done: false }))
    expect(finishSetupIssue({ deadline: '2026-12-08', milestones: m }, '2026-12-01')).toEqual({ kind: 'too_dense', suggest: '2026-12-16' })
  })
  it('ongoing hint needs 2 weeks of history and suggests recent+1', () => {
    const c = (d) => ({ sector: 'body', done: true, closedDate: d })
    const closed = ['2026-11-16', '2026-11-18', '2026-11-23'].map(c) // weeks: 2, 1 → avg 1.5 → round 2
    expect(ongoingTargetHint(5, 'body', closed, '2026-11-01', '2026-12-01')).toEqual({ suggest: 3 })
    expect(ongoingTargetHint(4, 'body', closed, '2026-11-01', '2026-12-01')).toBeNull()
    expect(ongoingTargetHint(9, 'body', closed, '2026-11-25', '2026-12-01')).toBeNull()
  })
})
```

- [ ] **Step 2: Run it to verify it fails.** Run `npm test`. Expected: FAIL (the new exports are missing).
- [ ] **Step 3: Implement the functions.**
  - `ongoingTargetHint`: `recent = Math.round(avg of done closedTasks in sector per full week, over the last 2 full weeks)`.
    - It requires `weekKeyOf(firstNight) <= ` the Monday 2 weeks before the current week.
    - It returns `{ suggest: recent + 1 }` when `perWeek > recent + ONGOING_HEADROOM`.
  - `finishSetupIssue` density: `remaining / max(1/7, nights to deadline / 7) > MAX_MILESTONES_PER_WEEK`. `suggest = shift(today, ceil(remaining / 7 * 7))`.
- [ ] **Step 4: Run the tests and verify they pass.** Run `npm test`. Expected: all PASS. Also run `npm run build` and check it still succeeds after moving `dueToday`.
- [ ] **Step 5: Commit.** `git commit -am "feat(goals): realism guard maths"`

---

### Task 3: Save migration (board → goals)

**Files:**
- Modify: `src/lib/goals.js` (add `migrateBoard`)
- Modify: `src/lib/saveFile.js` (`normalizeState`)
- Modify: `src/store.js`:
  - `initialData()`: add `goals: []` and `realismShown: null`; remove `boardCores` and `boardSubs`.
  - Persist `version: 3`.
- Test: `src/lib/goals.test.js`, `src/lib/saveFile.test.js`

**Interfaces:**
- Produces: `migrateBoard({ boardCores = [], boardSubs = [], tasks = [] }) => { goals: Goal[], tasks: Task[] }`.
  - Each core becomes `{ id: core.id, title, sector, kind: 'finish', outcome: '', obstacle: { text: '', cause: null }, plans: [], status: core.done ? 'done' : 'paused', statusAt: 0, createdAt: 0, createdDate: <passed today>, deadline: null, perWeek: null, needsPlan: !core.done, paid: true, weeksPaid: [], milestones }`.
  - Each milestone is `{ id: sub.id, title, done: sub.done, doneDate: null, paid: true, viaTask: false }`.
  - Tasks with `coreId` become `goalId` (and `coreId` is deleted).
  - The full signature is `migrateBoard(src, today)`.
- Goal shape used by every later task: the spec's model, plus `needsPlan`, `paid`, `weeksPaid: string[]`, and `milestones[].{paid, viaTask}`.

- [ ] **Step 1: Write the failing tests.**

```js
// goals.test.js
import { migrateBoard } from './goals'
it('migrates cores to paused goals, subs to paid milestones, coreId to goalId', () => {
  const out = migrateBoard({
    boardCores: [{ id: 'c1', title: 'Ship app', sector: 'project', done: false }, { id: 'c2', title: 'Old', sector: 'mind', done: true }],
    boardSubs: [{ id: 's1', title: 'Spec', coreId: 'c1', done: true }],
    tasks: [{ id: 't1', title: 'x', coreId: 'c1' }],
  }, '2026-12-01')
  expect(out.goals[0]).toMatchObject({ id: 'c1', status: 'paused', needsPlan: true, kind: 'finish', milestones: [{ id: 's1', done: true, paid: true, viaTask: false }] })
  expect(out.goals[1]).toMatchObject({ status: 'done', needsPlan: false })
  expect(out.tasks[0]).toEqual({ id: 't1', title: 'x', goalId: 'c1' })
})
```

```js
// saveFile.test.js
import { it, expect } from 'vitest'
import { normalizeState } from './saveFile'
import { initialData } from '../store'
it('old saves (load or import) come out migrated, and board keys are gone', () => {
  const { data } = normalizeState({ tasks: [{ id: 't1', title: 'x', sector: 'body', threat: 'LOW', coreId: 'c1' }], boardCores: [{ id: 'c1', title: 'Ship', sector: 'body', done: false }], boardSubs: [] }, initialData())
  expect(data.goals).toHaveLength(1)
  expect(data.tasks[0].goalId).toBe('c1')
  expect('boardCores' in data).toBe(false)
})
it('a save that already has goals is not re-migrated', () => {
  const { data } = normalizeState({ goals: [{ id: 'g', title: 'G' }], boardCores: [{ id: 'c1', title: 'x' }] }, initialData())
  expect(data.goals.map((g) => g.id)).toEqual(['g'])
})
```

- [ ] **Step 2: Run it to verify it fails.** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - In `normalizeState`, after the tasks are cleaned: if `Array.isArray(src.boardCores)` and `!Array.isArray(src.goals)`, set `({ goals: data.goals, tasks: data.tasks } = migrateBoard({ ...src, tasks: data.tasks }, defaults.lastSeen))`.
  - Update `initialData()` and bump the persist `version` to 3.
  - Check that `validTask` accepts tasks without `coreId`.
- [ ] **Step 4: Run the tests and verify they pass.** Run `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit.** `git commit -am "feat(goals): migrate Detective Board saves to goals"`

---

### Task 4: Store goal actions and lifecycle

**Files:**
- Modify: `src/store.js`:
  - Replace the board actions (`addCore`, `addSub`, `toggleSub`, `moveNode`, `removeCore`, `removeSub`, `scheduleCore`) with the goal actions below.
  - Add `goalId` and `milestoneId` params to `addTask`.
- Test: `src/store.goals.test.js` (jsdom; call `useStore.setState(initialData())` in `beforeEach`)

**Interfaces:**
- Consumes: `findGoal`, `migrateBoard` shape (Tasks 1 and 3)
- Produces store actions. Each returns `{ ok: boolean, reason?: string }` unless noted.
  - `addGoal(draft) => { ok, id, status }`. The draft is the spec fields. It is active when there are fewer than 3 active goals and `plans.length ≥ 1`; otherwise it is paused.
  - `updateGoal(id, patch)`
  - `activateGoal(id)`. Reasons: `'cap'`, `'needs_plan'`.
  - `pauseGoal(id)`
  - `dropGoal(id, reason: string)`. It clears `goalId` on open tasks and adds a journal entry `Dropped goal "<title>": <reason>`.
  - `retireGoal(id)`. Ongoing goals only. Sets status `done` and adds a journal entry, with no XP.
  - `completeGoal(id) => { ok, paidXp, paidCoins }`. Finish-line goals only, and every milestone must be done.
  - `addPlan(goalId, if, then)`, `removePlan(goalId, planId)`
  - `addMilestone(goalId, title)`, `toggleMilestone(goalId, msId)` (hand tick: flips `done` and `doneDate`, never pays)
  - `milestoneToTask(goalId, msId) => taskId`. Creates a MEDIUM task in the goal's sector with `goalId` and `milestoneId`.
  - `addTask({ ..., goalId = null, milestoneId = null })`
  - `activeGoals(st) => Goal[]`, exported as a selector.

- [ ] **Step 1: Write the failing tests.** Each case is one `it`:
  - With 3 active goals, `addGoal` returns `status: 'paused'` and `activateGoal` returns `{ ok: false, reason: 'cap' }`.
  - `addGoal` without plans makes the goal paused, and `activateGoal` returns `reason: 'needs_plan'`. A migrated goal with `needsPlan: true` also returns `needs_plan`, even with a plan, until `updateGoal(id, { needsPlan: false })` is called (the wizard does this on save).
  - `dropGoal` clears `goalId` on open tasks, leaves `closedTasks` untouched, and adds 1 journal entry.
  - `pauseGoal` keeps `goalId` on tasks.
  - `completeGoal` pays `{ paidXp: 150, paidCoins: 20 }` only when the goal is ≥ 7 nights old, has ≥ 2 milestones with `viaTask`, and `!paid`.
    - A second call returns `ok: false`.
    - A 3-night-old goal completes with `paidXp: 0`.
    - It returns `ok: false` while any milestone is open.
  - `toggleMilestone` never changes `sectors` XP.
  - `retireGoal` on a finish-line goal returns `ok: false`.
- [ ] **Step 2: Run it to verify it fails.** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement the actions** using the existing `uid`, `applyXp`, `addJournal` and `pushToast`. On completion, push an `ALFRED` toast with the neutral copy "Goal complete." and add a journal entry.
- [ ] **Step 4: Run the tests and verify they pass.** Run `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit.** `git commit -am "feat(goals): store actions and lifecycle"`

---

### Task 5: Rewards in completeTask, and the failure link

**Files:**
- Modify: `src/store.js` (`completeTask`; remove the `t.coreId` block at the old line 533)
- Modify: `src/lib/goals.js` (add `failureLink`)
- Test: `src/store.goals.test.js`, `src/lib/goals.test.js`

**Interfaces:**
- Consumes: `ongoingProgress`, `weekKeyOf` (Task 1); goal shape (Task 3)
- Produces:
  - `completeTask` return adds `goalBonusXp: number`.
  - `failureLink(goal, cause) => { plans: Plan[], matchesObstacle: boolean }`

- [ ] **Step 1: Write the failing tests:**
  - A MEDIUM task linked to an active goal earns `round(THREAT.MEDIUM.xp × 1.25)`. A LOW one-off linked task earns the base XP. A LOW routine linked task earns ×1.25. A task linked to a paused goal earns the base XP.
  - Closing a task that has a `milestoneId` ticks the milestone with `viaTask: true`. It pays +40 only if `!paid`, then sets `paid: true`.
    - Untick by hand, then close another task for the same milestone: +0.
  - The ongoing goal has `perWeek: 2`. The 2nd linked completion this week pays +30 and records the week in `weeksPaid`. A 3rd pays nothing. Removing a closed task and re-closing pays nothing, because `weeksPaid` already holds the week.
  - Linked completions for a paused goal pay no bonus.
  - `failureLink({ obstacle: { cause: 'freeze' }, plans: [p] }, 'freeze')` returns `{ plans: [p], matchesObstacle: true }`, and with `'ivy'` it returns `matchesObstacle: false`.
- [ ] **Step 2: Run it to verify it fails.** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The multiplier is applied alongside `mult × xpMult`.
  - Bonus XP goes to the goal's sector through `applyXp`.
  - The week check runs after the closed task is appended, using `ongoingProgress(goal, nextClosed, todayKey()).thisWeek >= perWeek`.
- [ ] **Step 4: Run the tests and verify they pass.** Run `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit.** `git commit -am "feat(goals): goal rewards and failure link"`

---

### Task 6: Intake. `@goal` token and goal pickers

**Files:**
- Modify: `src/store.js`:
  - `parseIntel(raw, goals = [])`: add `out.goalId`.
  - `processWiretap`: pass `fields.goalId`.
- Create: `src/components/GoalPicker.jsx`
- Modify: `src/components/CommandConsole.jsx`, `src/components/Wiretap.jsx` (or wherever the processing form is rendered: grep `processWiretap`), `src/components/ContextPanel.jsx`
- Test: `src/lib/goals.test.js` (matcher), `src/store.intel.test.js`

**Interfaces:**
- Produces:
  - `matchGoal(word: string, goals) => goal | null`, in `goals.js`. It is case-insensitive and matches active goals whose title, with spaces removed, starts with `word`. When there are several matches it picks the shortest title. When there are none it returns null.
  - `<GoalPicker value={goalId|null} onChange={(id|null) => void} />`. Lists active goals plus "No goal (errand)".

- [ ] **Step 1: Write the failing tests:**
  - `parseIntel('run 5k @run !high', [{ id: 'g', title: 'Run a 10k', status: 'active' }])` gives `goalId: 'g'`, and the title no longer contains `@run`.
  - An unknown `@xyz` stays in the title and gives `goalId: null`.
  - A paused goal never matches.
- [ ] **Step 2: Run it to verify it fails.** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement `matchGoal` and the parser token.** In `CommandConsole`, pass `activeGoals` to `parseIntel`, show a goal chip with the matched title, and add a `GoalPicker` that overrides the match. Pass `goalId` into `addTask`. In `ContextPanel`, add a `GoalPicker` and save it through `updateTask(id, { goalId })`. In the Wiretap processing form, add a `GoalPicker`.
- [ ] **Step 4: Run the tests and verify they pass.** Run `npm test` and `npm run build`. Both should pass.
- [ ] **Step 5: Commit.** `git commit -am "feat(goals): goal linking at intake"`

---

### Task 7: WOOP wizard

**Files:**
- Create: `src/components/GoalWizard.jsx`
- Modify: `src/store.js` (UI state, not persisted: `wizard: null | { goalId?: string }`, `openWizard(goalId?)`, `closeWizard()`)
- Modify: `src/App.jsx` (mount `<GoalWizard />` next to `<HarveyDeal />`)

**Interfaces:**
- Consumes: `addGoal`, `updateGoal`, `activateGoal` (Task 4); `finishSetupIssue`, `ongoingTargetHint` (Task 2)
- Produces: `openWizard(goalId?)`. With an id it edits an existing goal, starting at step 4 when `needsPlan`. Without one it creates a new goal.

- [ ] **Step 1: Build the 4-step modal.** It uses the existing modal pattern (`AnimatePresence`, the same overlay as `HarveyDeal.jsx`).
  - **Step 1 (Wish):** title, a kind toggle (Finish line / Ongoing) and a sector select.
  - **Step 2 (Outcome):** one line, "If you get there, what changes?" It is skippable.
  - **Step 3 (Obstacle):** "What inside you is most likely to stop you?" A text field plus 4 cause chips, labelled with `ROGUES[k].cause`.
  - **Step 4 (Plan):**
    - If-then rows. The first "If" is prefilled as `If I notice ${cause.toLowerCase()}…`, and there is an "+ another" button.
    - Then either deadline + milestone list (finish-line) or a `perWeek` stepper from 1 to 14 (ongoing).
    - The inline realism message comes from `finishSetupIssue` / `ongoingTargetHint`, with a one-click "Use suggestion".
  - Enter moves to the next step, Esc closes, and the Back button keeps what was typed.
  - "Save" calls `addGoal`/`updateGoal` and sets `needsPlan: false`. When the goal ends up paused because of the cap, it shows "Saved as paused. You already have 3 active goals."
  - "Save draft" from any step stores the goal paused.
- [ ] **Step 2: Verify manually.** Run `npm run dev`, open the wizard from the Goals strip (Task 9) or the console with `useStore.getState().openWizard()`, and check:
  - you can create one goal of each kind;
  - a 4th goal saves as paused;
  - a past deadline shows the warning;
  - Esc keeps nothing;
  - the whole flow takes under 2 minutes.
- [ ] **Step 3: Commit.** `git commit -am "feat(goals): WOOP wizard"`

---

### Task 8: Goals tab, replacing the Detective Board

**Files:**
- Create: `src/components/GoalsTab.jsx`, `src/components/GoalCard.jsx`
- Delete: `src/components/DetectiveBoard.jsx`
- Modify:
  - `src/constants.js`: in `TABS`, replace `board` with `{ id: 'goals', label: 'Goals', sub: 'WHY · PLAN · PROGRESS', icon: 'Target' }`.
  - `src/App.jsx`: route `goals` to `<GoalsTab />`.
  - `src/components/Sidebar.jsx`: add the `Target` icon to its icon map, if it has one.
  - `src/components/DispatchGrid.jsx`: the whisper now uses the goal's milestones through `task.goalId` instead of `boardSubs`.

**Interfaces:**
- Consumes: `finishProgress`, `ongoingProgress`, `nextAction` (Task 1); the Task 4 actions; `openWizard` (Task 7)
- Produces: `<GoalCard goal compact={boolean} />`, reused by Task 9.

- [ ] **Step 1: Build `GoalCard`.**
  - **Header:** title, sector accent, and a kind badge.
  - **Progress:**
    - Finish-line goals show a bar with `done/total` and an On track / Behind / Overdue pill, or "Add milestones".
    - Ongoing goals show 7 week dots filled to `thisWeek`, the `target`, and the text "`met` of `of` weeks".
  - **Next action:** a task gets "Focus" (calls the existing `startFocus`) and "Schedule" (calls `assignToTodayNextSlot`). A milestone gets "Make it a task" (calls `milestoneToTask`). For none, it shows an inline input "What's the next step?" that calls `addTask` with `goalId`.
  - **Expanded (non-compact) view:** outcome, obstacle, an editable if-then list, an editable milestone list with tick boxes, and actions (Pause/Activate, Drop with a reason prompt, Complete or Retire, Edit → wizard).
  - Goals with `needsPlan` show "Finish setting up" (calls `openWizard(id)`).
- [ ] **Step 2: Build `GoalsTab`.** It has an Active section (up to 3 cards plus an "+ New goal" button that is disabled at the cap, with the tooltip "3 active is the limit. Pause one first.") and collapsible Paused, Done and Dropped sections.
- [ ] **Step 3: Delete the board and update references.** Delete `DetectiveBoard.jsx`. A stored `activeTab: 'board'` already falls back to Mission Control, but map `'board'` to `'goals'` in `App.jsx`. Then run `grep -rn "boardCores\|boardSubs\|coreId\|DetectiveBoard" src`. Expected: no hits except in migration code and tests.
- [ ] **Step 4: Verify.** Run `npm run build`, which should succeed. Then, in `npm run dev`, load a save that has board cores (create them in an old build, or inject them through Backup import) and confirm they appear as paused goals marked "Finish setting up", with their milestones.
- [ ] **Step 5: Commit.** `git commit -am "feat(goals): Goals tab replaces Detective Board"`

---

### Task 9: Goals strip on Mission Control, plus the errand tag

**Files:**
- Create: `src/components/GoalsStrip.jsx`
- Modify: `src/App.jsx` (render `<GoalsStrip />` first in the `mission` block, above `<BatPanel />`), `src/components/TaskItem.jsx`

**Interfaces:**
- Consumes: `GoalCard compact` (Task 8), `activeGoals` (Task 4), `openWizard` (Task 7)

- [ ] **Step 1: Build `GoalsStrip`.** It's a `col-span-12` row of up to 3 compact `GoalCard`s. With 0 active goals it shows a single call to action: "Set your first goal (2 min)" (calls `openWizard()`). With paused goals but no active ones, it adds "or activate a paused goal" (calls `setTab('goals')`).
- [ ] **Step 2: Add tags to `TaskItem`.** When active goals exist, a task without a `goalId` shows a small muted `ERRAND` tag. A linked task shows the goal title (truncated to 18 characters) in the goal's sector accent, dimmed with "· paused" when the goal is paused. A `goalId` that no longer resolves through `findGoal` shows as an errand.
- [ ] **Step 3: Verify.** Run `npm run build`, which should succeed. In dev at 1280×720, check that the strip and the first Case File row are both visible without scrolling.
- [ ] **Step 4: Commit.** `git commit -am "feat(goals): goals strip and errand tags"`

---

### Task 10: Realism notice and failure-link UI

**Files:**
- Modify: `src/store.js` (add `markRealismShown()`, which sets `realismShown: todayKey()`, and `moveNewestToBacklog()`, which takes the open committed one-off task with the highest `createdAt` that is not scheduled in Dispatch and calls `setStatus(id, 'backlog')`)
- Modify: `src/components/CommandConsole.jsx`, `src/components/ArkhamWing.jsx`
- Test: `src/store.goals.test.js`

**Interfaces:**
- Consumes: `capacity`, `tonightLoad`, `overload` (Task 2); `failureLink` (Task 5); `openWizard` (Task 7)

- [ ] **Step 1: Write the failing tests.**
  - `moveNewestToBacklog` moves the newest unscheduled committed one-off, and never moves a routine or a task assigned in `schedule`.
  - `markRealismShown` sets tonight's key.
- [ ] **Step 2: Run it to verify it fails.** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Store:** add the two actions.
  - **Console:** after a commit, if `realismShown !== todayKey()` and `overload(tonightLoad(...).length, capacity(...))`, show one line: `That's ${load} for tonight; you've been finishing about ${Math.round(cap)}. Park some in the backlog?` It has buttons "Move newest to backlog" and "Keep it". Both call `markRealismShown()`.
  - **ArkhamWing:** after `tagFailure` on a closed task that has a `goalId`, show that goal's if-then plans inline. When `!matchesObstacle`, also show "Add an if-then for this", which calls `openWizard(goalId)` at step 4.
- [ ] **Step 4: Run the tests and the build.** Run `npm test` and `npm run build`. Both should pass.
- [ ] **Step 5: Commit.** `git commit -am "feat(goals): realism notice and failure link"`

---

### Task 11: Docs and an end-to-end check

**Files:**
- Modify: `README.md` (add a "Phase 3 — Goal layer" section, in the style of the existing Phase sections, that lists what changed and where it lives)

- [ ] **Step 1: Write the README section.**
- [ ] **Step 2: Run the full check.** Run `npm test && npm run build`. Expected: all pass. Then, in `npm run dev`, walk through this:
  1. Import an old save that has board cores.
  2. Finish setting up one migrated goal.
  3. Create one goal of each kind.
  4. Link a task with `@goal`.
  5. Close it and check the bonus and progress.
  6. Turn a milestone into a task and close it.
  7. Over-commit tonight and see the realism line once.
  8. Fail a linked task and see its plans.
- [ ] **Step 3: Commit.** `git commit -am "docs: Phase 3 goal layer"`
