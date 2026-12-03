# Vigil: the Coach, a simpler app, and a design pass

Date: 2026-12-02. Builds on the Phase 2 rebrand (`phase-2-rebrand`, PR #4).

## Intent

The app does too much on one screen. The first screen stacks five panels, and
about a dozen pop-ups and floating bars compete for attention. The user wants:

1. **A simpler app.** Fewer tabs, one obvious next thing to do, less to read.
2. **Accountability that feels personal.** A character with a real-looking face
   pops up, calls you out on your tasks, and makes you answer. The user wants him
   harsh: he mocks you and uses cutting words to make you feel bad when you
   slack, in the spirit of a merciless drill coach (the user's references are a
   brutal music teacher from a film and a tough sergeant from a sitcom).
3. **A better-looking app.**

Plus one housekeeping item: the GitHub repo was renamed to **NightMan**, so the
git remote and the `homepage` field must point there.

## Goals

- Three tabs: **Today**, **Goals**, **You**. Today answers "what do I do now?"
  in one glance.
- One character, **the Coach**, is the app's only voice. He replaces the Keeper
  toasts, the morning briefing and the end-of-day debrief.
- The Coach pops up on his own, says a cutting line, and makes you pick one of a
  fixed set of answers. Each answer changes what happens next and his face.
- Five original AI portraits of the Coach, one per mood.
- A design pass: calmer type, more space, larger touch targets, works on a phone.
- Old saves keep working. No data is deleted; features that leave the screen
  keep their stored fields.

## Non-goals

- No real humans, accounts, or server. The Coach is a character the app plays.
- No intensity setting. **Brutal only** (user's decision). No "gentle mode".
- No new goal features. Phase 3's goal layer stays as it is, restyled.
- No native mobile app.

## Anti-goals (it fails if...)

- It **looks like Fletcher or Terry**, or quotes them. The Coach is original:
  own name, own face, own lines. The branding guard is extended to his lines.
- His insults **attack who you are** instead of what you did. He uses words like
  pathetic, soft, lazy, excuses, weak, but never slurs, never your looks, body,
  race, gender, sexuality, religion, family, and never anything about dying,
  self-harm, or "you're worthless as a person". A test enforces a banned-word list
  on every line he can say.
- He **piles on someone having a real crisis**. "I'm not okay today" always
  silences him until tomorrow, with no penalty.
- He **becomes noise**. At most 3 unprompted check-ins a day, spaced out.
- The simplification **loses data** or breaks old saves.

## Approaches considered

1. **Remodel in place (picked).** Keep the store, save format, scoring and
   timers. Rebuild the screen as three tabs, remove the extra overlays from the
   screen, make the Coach the one voice, restyle. Large but every step is
   testable on its own, and saves are untouched.
2. **A "Simple mode" switch.** New clean screen by default, old busy app one click
   away. Safest, but two designs to maintain forever, and the old one holds the
   design back. Rejected.
3. **Rebuild the UI from scratch** on the same store. Most consistent look, most
   work and regression risk, little gain over 1. Rejected.

The user picked 1.

## The Coach

### Who he is

- Name: **Voss** (builder may keep it; it's a placeholder the user saw and didn't
  object to). Shown as "VOSS" in labels.
- An original drill-coach type: a weathered man in his 50s, shaved head, grey
  stubble, black training jacket, hard stare. Photo-realistic portrait style,
  dark red rim light to match the app. He must not resemble any real actor or
  known character.
- **Five portraits**, same man, same framing (head and shoulders, square):
  `neutral` (flat stare), `contempt` (sneer, slight head tilt), `fury` (shouting),
  `nod` (grudging approval, arms crossed, no smile), `quiet` (looking away,
  softer light). Files: `public/assets/coach/{mood}.webp`, about 512px square.
- Generated with the same Higgsfield pipeline as the rebrand art: one draft of
  `neutral` for the user to approve, then the other four using `neutral` as the
  reference image for consistency. Budget cap: 15 credits.

### When he shows up (unprompted check-ins)

At most **3 per local day**, at least **90 minutes apart**, only while the app is
open, and only between **08:00 and the night boundary** the app already uses
(`getNightEndsHour`, evening side: up to 23:00). Triggers, in priority order:

1. **Return after a miss.** First app open of the day when yesterday had a failed
   or rolled-over task.
2. **Overdue task.** A pending task past its due day.
3. **Idle.** No task completed for 4 hours while pending tasks exist for today.
4. **Promise check.** He comes back at the time you promised (see answers). These
   follow-ups **do not count** toward the 3, but still respect the 90-minute gap
   from an unprompted one only if they are not yet due.

Each check-in is about **one task**: the most urgent pending one (existing threat
sort). If there are no pending tasks, there is no check-in.

If the tab is hidden when a check-in fires and notification permission is
granted, a browser notification shows his line ("VOSS: ..."), reusing the
existing notify path. Clicking it focuses the tab, where the pop-up waits.

### The pop-up

A bottom sheet over a dark scrim (mockup B, approved): portrait on the left, his
line on the right, then four answer buttons in a 2x2 grid, and a small text link
under them. It cannot be dismissed by clicking outside or Esc: you must answer.

Answers:

| Answer | What happens | His face and reply |
|---|---|---|
| **Starting now** | Starts the focus timer (existing Deep Watch) on that task. Records a promise: "starting X". | `neutral` → "Then move." |
| **Already done** | Marks the task complete (normal scoring). One time in four he asks "Prove it. What did you do?" with a one-line text box; the answer goes to the Journal. | `nod` |
| **I was slacking** | A roast, then "When?" with three chips: in 30 min, in 1 hour, tonight (20:00). Records a promise and schedules a promise check. | `contempt` |
| **Something more important came up** | "Like what?" with a list of today's other pending tasks plus "something not in here" (one-line text, filed to the Journal). Records a promise that the chosen task gets done today; checked at the night boundary. The original task is left as is. | `contempt` |
| *I'm not okay today* (small link) | He goes silent until tomorrow: no check-ins, no end-of-day reckoning. The answer itself costs nothing; that night's normal rollover still runs. | `quiet` → one short, plain line, no insult ("Fine. Tomorrow."). |

**Broken promises** turn him to `fury` at the next check-in: you said "starting
now" and broke or abandoned the focus timer; a "slacking" promise time came and
the task is still pending; the "more important" task wasn't done by night's end.
His next line names the broken promise.

**Broken promises also cost XP** (user's decision): `PROMISE_BROKEN_XP = 30`,
taken from the promised task's life area when the promise is judged broken, on
top of any existing penalty (so a broken "starting now" also pays the existing
focus-break penalty of 50 XP and streak reset). Each promise is charged at most
once. A kept promise costs and earns nothing extra.

**"I'm not okay today" silences him only** (user's decision): no check-ins and
no reckoning for the rest of the day, but rollover penalties and streak rules
still apply that night, and promises made earlier that day are still judged.

### End-of-day reckoning

Replaces the Ward Debrief. Same timing as today (23:30, or the existing check),
only if there were failures today and he isn't silenced. His face is `fury` if a
promise was broken today, else `contempt`. Same "why?" text box as the Debrief,
same effect (written to the Journal, halves the Entropy toll as today).

### Small reactions

The existing toast queue stays, but every toast is spoken by the Coach: his
small portrait (`nod` for good news, `contempt` for bad) replaces the icon, and
the label is "VOSS". Toast copy is rewritten in his voice. Same one-at-a-time
queue behaviour.

### His lines

All new, original, in a `COACH` block in `constants.js`, grouped by situation:
`checkin.overdue`, `checkin.return`, `checkin.idle`, `checkin.promiseBroken`,
`reply.starting`, `reply.done`, `reply.proveIt`, `reply.slacking`,
`reply.moreImportant`, `reply.notOkay`, `reckoning`, plus toast lines replacing
`KEEPER.*`. At least 8 lines per check-in type, 4 per reply. Lines may use
`{task}`, `{hours}`, `{promise}` placeholders.

Tone (Brutal, the only setting): short, contemptuous, specific to what you did.
Examples of the register: "Budget review. Two days overdue. Pathetic. Well?" /
"You opened this app four times today and did nothing. Soft." / "Excuses. You
have a drawer full of them." / "Done? Prove it."

A test checks every line against a banned list (slurs, body and identity words,
death and self-harm words, "worthless", "kill", "die") and against the existing
DC denylist, plus a short list of the reference characters' names and
catchphrases.

## The simpler app

### Tabs

**Today** (default, single column, max width ~720px):
1. **Next move** card: the most urgent pending task, its goal, and three
   buttons: Start now (focus timer), Done, Later (moves to tomorrow).
2. **Goals strip**: active goals as small progress bars (existing GoalsStrip).
3. **Today's list**: pending then done, one line each, tap to expand inline for
   edit/delete. Replaces CaseFile and the right-hand ContextPanel.
4. **Add a task** bar at the bottom of the list: a plain text box that keeps the
   existing quick parser (`#sector`, `!threat`, `tomorrow`, `daily`) so nothing is
   lost, with a small "?" hint. Cmd/Ctrl+K focuses it.

**Goals**: the existing GoalsTab and GoalWizard, restyled.

**You**:
- Alter ego card (existing), with the progress art (HeroPanel, smaller) and
  the five life areas with levels (Sectors).
- Stats: streak, the 30-day chart and the year heatmap (Analytics +
  LongWatchHeatmap merged into one section).
- Journal.
- Settings: notifications, sound on/off, night boundary, backup/export/import,
  reset (from BackupPanel/Metrics).

Navigation: a top bar with the three tabs as pills and the emblem on the left.
On phones, the tabs move to a bottom bar. The left Sidebar and the right
ContextPanel are removed.

### What leaves the screen

These components are removed from the app and their unprompted triggers are
switched off. Their **stored fields stay** in the save (and in
`migrateLegacyIds` / validation) so old saves load and export unchanged.

| Removed | Why / what replaces it |
|---|---|
| IntroSequence (6s boot animation) | Slows every open. App opens straight to Today. |
| Sidebar, ContextPanel | Replaced by tabs and inline task expand. |
| CommandConsole overlay | Replaced by the inline add bar (same parser). |
| Wiretap brain-dump bar and backlog | Extra intake path. Existing intel items are converted to normal tasks for today once, on load. |
| DailyBriefing, WardDebrief, KeeperToaster look | Replaced by the Coach. |
| DispatchGrid (weekly time-slot grid) | Too heavy. Existing slot assignments are ignored on screen. |
| UtilityBelt, Armory, Workshop (gadgets, research, Second Dawn) | Marks economy. Coins stay in the save, hidden. |
| RogueBossFight, ShadowPanel, WardWing, WagerPanel | Extra game layers. `ensureBoss`, the Wager offer and mutation stop firing; their fields stay. |
| Beacon, MaskToggle and Day Self theme, mask glitch, ambient soundscape | One theme. `mode` stays in the save, fixed to `mask`. Sound setting kept only for the Coach's pop-up sting if any (builder's call; default no sound). |
| AlibiModal, the lock/prep flow | Tied to removed features. |

Scoring that stays: XP, levels per life area, streak, completion log, goals and
milestones, focus timer rewards, task failure at rollover.

### Design pass

- **Type**: one clean sans for UI and body (Inter, via Google Fonts), one display
  face for big numbers and his lines (keep Chakra Petch for headings only). Drop
  the all-caps wide letter-spacing on body text. Body 15-16px.
- **Colour**: keep the dark red identity but calmer: near-black background,
  one dark card colour, one accent red for primary actions, a muted text colour.
  Remove scanlines, CRT effects, neon glows except on the Coach pop-up.
- **Space and shape**: 12-16px radius cards, 16px+ padding, 44px minimum touch
  targets, single column on Today.
- **Motion**: short (150-250ms) fades and slides only. The Coach pop-up slides
  up; nothing else animates on load.
- Phone width 375px works with no horizontal scroll.

## Housekeeping

- `git remote set-url origin https://github.com/rajatmitra97/NightMan.git`.
- `package.json` `homepage`: `https://rajatmitra97.github.io/NightMan/`.
- The branding test: "NightMan" is allowed (it's the repo name, used only in
  `homepage` and README links).

## Testing

- Store tests for the Coach scheduler: cap of 3, 90-minute gap, quiet hours,
  trigger priority, no check-in without pending tasks, silenced day.
- Store tests for each answer's effect and for promise tracking (kept, broken).
- Line-safety test (banned words, denylist).
- Migration test: an old save with intel, boss, wager, slots, gadgets loads,
  shows its tasks on Today, and exports with its old fields intact.
- Existing 108 tests stay green (tests for removed components are removed with
  them; store tests for still-stored logic stay).
- Browser check at desktop and 375px: Today, Goals, You, a forced check-in for
  each answer, a toast, the reckoning.

## Calls made after the builder check

These were settled by Claude (not the user) as sensible defaults:

- **Overdue tasks stay open.** Rollover still charges the failure penalty, but
  no longer locks the task. It stays pending and overdue, so the Coach can name
  it and you can still finish it. Tasks locked in old saves are unlocked once on
  load. The Alibi path is gone.
- **The check-in window is a fixed 08:00 to 23:00** local time.
- **The reckoning's reward is XP.** Writing the "why?" refunds half of today's
  failure XP penalties (coins are hidden, so a coin refund would be invisible).
- **Backlog and future tasks.** Today gets a collapsed **Later** section under
  the list, showing backlog tasks and tasks scheduled for future days, so no
  task is stranded off screen. "Later" on the Next move card sends the task
  there (scheduled for tomorrow).
- **Removed features stop scoring.** On load and at rollover: any lit Beacon
  (signal) is cleared with no penalty, a pending Wager is dropped with no
  penalty, and the Entropy toll for unvisited time slots stops. The stored
  fields stay.

## Left to the builder

- Exact Coach state shape (suggest `coach: { day, count, lastAt, silencedDay,
  promises: [...] }`, persisted, with a store version bump and a migration
  default).
- Exact line wording within the rules above.
- Which removed components are deleted vs left unused (prefer delete, with their
  tests).
- Whether the "Later" button on the Next move card uses the existing reschedule
  path or sets the due day to tomorrow.
