# Goal Layer — Design (Phase 3)

**Date:** 2026-12-01
**Status:** Draft, awaiting approval

## Intent — why this exists

The app is meant to help people *achieve goals*: set realistic goals, build
routines that actually work, and stay accountable. Today it has no concept of a
goal. Everything is a flat task (title, sector, threat, recurrence), so the app
behaves like a task manager with a points system. The goal layer gives every
piece of work a reason to exist and lets the app measure progress toward
something the user cares about. This is the foundation that Phase 4 (routine
engine) and Phase 5 (companion, weekly review, penalty rebalance) build on.

The psychology it rests on:

- **WOOP / mental contrasting** (Oettingen): Wish → Outcome → Obstacle → Plan.
  Naming the obstacle up front works better than positive visualisation alone.
- **Implementation intentions** (Gollwitzer): "If <situation>, then I will
  <action>" plans substantially raise follow-through.
- **Goal-setting theory** (Locke & Latham): specific, challenging but attainable
  goals. Too many goals dilute effort, hence a hard cap.
- **Planning fallacy**: people over-commit, so the app compares commitments
  with what the user has actually been finishing.

## Goals

1. A user can hold **at most 3 active goals**. Others can be parked as
   *paused* ("someday").
2. Two goal types, chosen per goal:
   - **Finish-line**: a deadline plus milestones ("Run a 10k by March 1").
   - **Ongoing**: a weekly rhythm with no end ("Train 3× a week").
3. Creating a goal walks through **WOOP** in four short steps, ending with at
   least one **if-then plan**. Target time to finish: under 2 minutes.
4. Every task can link to a goal. Unlinked tasks are still allowed and are
   shown as *errands*.
5. Each active goal always shows **its next action** and **its progress**
   (on track or behind).
6. A **realism guard** warns, and never blocks, when:
   - tonight's commitments exceed recent capacity;
   - a finish-line goal's required pace exceeds the user's recent pace;
   - an ongoing goal's weekly target is far above what the user has been doing.
7. When a goal-linked task fails and is tagged with a cause, the app connects
   it to the goal's named obstacle and the user's if-then plans.
8. The Detective Board is rebuilt into the Goals tab, and existing board data
   is migrated without loss.

## Non-goals (later phases)

- Renaming away from DC IP (Phase 2, a separate pass). New UI copy in this
  phase should be **neutral** ("Goal", "Next action", "If-then plan") so the
  rebrand has less to touch.
- The routine engine: anchors, 2-minute versions, automaticity (Phase 4).
- The companion, weekly review, and rebalancing penalties into rewards
  (Phase 5). Existing penalties stay exactly as they are in this phase.
- AI or LLM features, accounts, sync, sharing.

## Anti-goals (failure even if it technically works)

- Goals become one more list nobody opens. They must be on the first screen of
  Mission Control.
- The WOOP flow is so long that users skip it or type junk to get through.
- The realism guard nags or blocks. It speaks once per situation and
  can be dismissed.
- Existing saves lose board data, tasks, or progress.
- Users farm XP by linking trivial tasks to goals.

## Constraints

- React 18 + Vite + Zustand (`persist`, localStorage key `wayneOSv3`), Tailwind,
  Framer Motion. No backend.
- Save format is versioned. `initialData()` in `src/store.js` is the single
  list of persisted keys, and `normalizeState` / `migrate` handle old saves.
  New keys must go through this.
- `closedTasks` is capped at 400 entries. `completionLog` holds per-night
  `{date, points, count, arkham}`.
- Nights, not days: all date keys come from `todayKey()` (a night ends at
  `nightEndsHour`). Weeks for ongoing goals use night keys, Monday to Sunday.
- There are no tests in the project yet.

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Rebuild the Detective Board into the Goals tab.** Cores → goals, subs → milestones. | Migration work, and the corkboard visual goes away. One planning system. | **Chosen** |
| B. Add goals as a new entity next to the board. | Least migration work, but two places to plan: the sprawl this phase exists to remove. | Rejected |
| C. Treat each sector as a goal. | No new entity, but too coarse: a sector holds several goals and a goal can cross sectors. | Rejected |

The user chose to support **both goal types** (finish-line and ongoing) and
handed the build approach to Claude, who picked **A**.

## Design

### Data model (new persisted key `goals: []`)

```js
goal = {
  id, createdAt, createdDate,          // createdDate = todayKey()
  title,                               // the Wish, e.g. "Run a 10k"
  kind: 'finish' | 'ongoing',
  sector,                              // one of SECTOR_ORDER (for XP + colour)
  outcome,                             // "What will it feel like / change?" (1 line)
  obstacle: { text, cause },           // cause ∈ ROGUE_ORDER (riddler|freeze|ivy|bane) or null
  plans: [{ id, if, then }],           // ≥1 required to activate
  status: 'active' | 'paused' | 'done' | 'dropped',
  statusAt,                            // when status last changed
  // finish-line only
  deadline,                            // night key 'YYYY-MM-DD'
  milestones: [{ id, title, done, doneDate }],
  // ongoing only
  perWeek,                             // target linked completions per week (1–14)
}
```

- Tasks gain an optional `goalId`. Closed tasks keep it, because they already
  copy the task.
- Optional `milestoneId` on a task: closing that task ticks the milestone.
- **Cap:** `activateGoal` refuses a 4th active goal and explains why.
  Creating a goal while 3 are active saves it as *paused*.
- **Dropping is first-class.** "Drop goal" asks for a one-line reason, which is
  filed to the journal. Linked open tasks become errands (`goalId` cleared).
  It costs nothing: letting go of a goal that no longer fits is healthy.

### Lifecycle rules *(Claude's calls, settled after builder review)*

- **Milestones** can be ticked by hand from the Goals tab, because real work
  happens outside the app. They also tick automatically when a task carrying
  their `milestoneId` closes.
  - **Only the task-closed path pays the milestone bonus.** A hand tick pays
    nothing.
  - Each milestone keeps a `paid` flag, so unticking and re-ticking never
    pays twice.
- **Finish-line completion:**
  - When the last milestone is ticked, the card offers "Mark goal complete".
    The user confirms; it never completes silently.
  - The +150 XP / +20 coins goal bonus is paid only if the goal is ≥ 7 nights
    old and at least 2 of its milestones were closed through tasks. Otherwise
    the goal completes with the journal entry but no bonus.
  - The goal keeps a `paid` flag.
- **Ongoing goals** never pay a completion bonus. The user can *retire* one
  (status `done`, journal entry, no XP) or pause or drop it.
- **Paused goals:**
  - Linked tasks keep their `goalId` and show the goal tag, dimmed with a
    "paused" label rather than *errand*.
  - They earn **no** +25% and do not count toward progress or weekly bonuses.
  - Pausing never unlinks tasks; only dropping does.
  - Goal pickers and `@goal` offer **active goals only**.
- **Bonus stacking:** the +25% multiplies alongside the Signal ×3 and the boss
  buff (all multiplicative), applied in `completeTask`.

### Progress (pure functions in a new `src/lib/goals.js`)

- **Finish-line:** `done milestones / total`. Pace = expected fraction by
  now = `(today − createdDate) / (deadline − createdDate)`.
  - Status is **on track** if `progress ≥ expected − 0.10`, **behind**
    otherwise, and **overdue** after the deadline.
  - A goal with no milestones shows "Add milestones" instead of a percentage.
- **Ongoing:** linked completions in the current Mon–Sun night-week, compared
  with `perWeek`. Also shows a 4-week consistency figure (weeks where the
  target was met, out of the last 4, or out of the weeks since creation if
  fewer).
- **Next action:** the first open linked task (scheduled tonight first, then
  by threat order). Otherwise the first open milestone, as a prompt to
  "turn this into a task". Otherwise "What's the next step?" with an inline
  add.

### Realism guard (pure functions in `src/lib/goals.js`)

- **Capacity** = mean `completionLog.count` over the last 14 nights, counting
  nights with zero completions as 0, from `firstNight` onward. With fewer than
  7 nights of history it stays silent (cold start).
- **Tonight's load** = open, non-backlog tasks that are due tonight. That means
  one-offs that aren't in the backlog plus routines due tonight that aren't
  done yet. If the load is more than `max(3, 1.2 × capacity)`, the intake
  console shows one line: *"That's N for tonight; you've been finishing about
  M. Park some in the backlog?"* with a one-click "Move newest to backlog".
  It's shown at most once per night. Dismissing it is free.
- **Finish-line pace check (at creation, and when milestones/deadline
  change):** required pace = remaining milestones ÷ weeks to deadline. The
  user's milestone pace isn't knowable at creation, so this check only
  catches impossible setups: a deadline in the past, or more than 7
  milestones per remaining week. It suggests a new date.
- **Ongoing target check (at creation):** if `perWeek` > recent weekly
  completions in that sector + 2 (with ≥2 weeks of history), it suggests
  starting at that number + 1: *"Start smaller, raise it once it sticks."*

### WOOP creation flow

A modal with 4 steps, keyboard-first, every step one screen:

1. **Wish**: title, kind (finish-line / ongoing), sector.
2. **Outcome**: "If you get there, what changes?" (one line, optional
   but encouraged).
3. **Obstacle**: "What inside you is most likely to stop you?" A text field
   plus a pick from the four existing causes (shown neutrally by their
   `cause` text, not villain names).
4. **Plan**: at least one if-then. The "if" is prefilled from the obstacle,
   e.g. "If I catch myself overthinking…". Then, depending on the kind,
   either deadline + milestones (finish-line) or the weekly target (ongoing).
   The realism checks run inline here.

The plan step can be saved as a draft (paused) if the user stops early.
Activating a goal requires at least one if-then.

### Where it appears

- **Mission Control, top (above the Case File):** a compact *Goals strip*
  with up to 3 cards. Each card shows the title, a progress bar or weekly
  dots, the on-track/behind state, and the next action, with a one-click
  start or schedule. When there are no goals, the strip shows "Set your first
  goal (2 min)".
- **Goals tab** (replaces the Detective Board tab, same position): full
  goal cards with WOOP details, editable plans and milestones, plus sections
  for paused, done and dropped goals.
- **Intake:** the Cmd+K console gets an `@goal` token (fuzzy-matched to
  active goal titles) and a goal picker chip. The Wiretap "process" step and
  the task dossier (ContextPanel) get a goal picker. When there are active
  goals, the default is "no goal", and unlinked tasks show a small *errand*
  tag.
- **Failure link:** when a closed task that has a `goalId` is tagged with a
  cause in the Arkham Wing, the app shows that goal's if-then plans and, if
  the cause differs from the named obstacle, offers "Add an if-then for
  this".

### Rewards (small, anti-farming)

- Goal-linked completions earn **+25% XP**. Errands are unchanged.
- **Milestone done:** a one-time bonus (+40 XP to the goal's sector).
- **Ongoing week met:** a one-time bonus per week (+30 XP), granted when the
  target is hit.
- **Finish-line goal completed:** +150 XP and +20 coins, plus an entry in the
  journal.
- Anti-farming: the +25% only applies to tasks of threat MEDIUM or above, or
  to routines.
- Penalties are unchanged in this phase.

### Migration (persist version bump)

- `boardCores` → `goals`. Each core becomes a **paused** finish-line goal
  with no deadline, carrying its title, sector and `done → status 'done'`.
  It is flagged `needsPlan: true`, which the UI shows as "Finish setting up".
  It must go through the plan step before it can be activated.
- `boardSubs` → milestones of their core's goal (keeping `done`).
- Tasks with `coreId` → `goalId` (same goal), and `coreId` is removed. They
  become plain goal-linked tasks: closing one no longer finishes anything,
  because the old "closing this finishes the core" rule doesn't survive. *(Claude's call.)*
- Migration **never pays rewards**. Migrated milestones are marked `paid`.
- `boardCores` and `boardSubs` are removed from `initialData()` after
  migration. Imports of old saves go through the same migration.
- `scheduleCore` is replaced by "turn milestone into task". The corkboard
  component (`DetectiveBoard.jsx`) is deleted.

## Left to the builder

- Exact component split, styling within the existing theme, and animation.
- Fuzzy-match details for `@goal`.
- Adding **Vitest** for the pure functions in `src/lib/goals.js` (progress,
  pace, capacity, migration). This is Claude's call: the project has no tests,
  and this logic is easy to get subtly wrong.
