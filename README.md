# Vigil

**Become who you're training to be.**

Vigil is a goal and discipline system dressed as a night-watch game. You name
the alter ego you are training to become, set at most three goals with a real
plan behind them, and keep a vigil every night: close the cases that move
those goals, and watch the city of Ashmoor, your lair, your gear and your
training rig grow stronger as you do.

It is deliberately not a to-do list. Every piece of it is built on techniques
with evidence behind them:

| Technique | Where it lives |
|---|---|
| **Self-distancing** — acting as an admired alter ego builds persistence | the alter ego you name and wear (`IdentityModal.jsx`, the Mask toggle) |
| **WOOP / mental contrasting** — wish, outcome, obstacle, plan | goal setup (`GoalWizard.jsx`) |
| **Implementation intentions** — "if X, then I will Y" | every goal needs at least one if-then plan |
| **Goal-setting theory** — specific, hard but reachable, few at a time | 3 active goals max; finish-line and ongoing goals |
| **Planning-fallacy guard** — commit to what you actually finish | the realism guard in Cmd+K and at goal setup |
| **Timeboxing** — when and where, decided ahead | the Watch Grid |
| **Obstacle diagnosis** — name why something failed | the Ward: the Fog, the Frost, the Lure, the Weight |

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest
npm run build    # production bundle in /dist
```

## Stack

React 18 + Vite · Tailwind CSS · Framer Motion · Recharts · Zustand (+ persist,
localStorage key `vigil`) · Lucide icons · Vitest.

## The world

- **Ashmoor** — the city you watch over.
- **The Keeper** — your mentor and the app's single voice for alerts.
- **The Shadow** — the critic who mocks a slack night and, rarely, praises.
- **Entropy** — what you pay for commitments left to rot.
- **The Wager** — when a 7-night streak breaks: take the scar, or bet the next night.
- **The Beacon** — one priority case a night, worth triple.
- **Marks (MK)** — earned only by closing cases; spent in the Armory and the Workshop.
- **Your codename** climbs from the Witness to the Legend, and the last stage is
  the name you chose.

## File map

```
src/
  store.js            zustand: persistence, XP, Marks, goals, recurrence, the Keeper
  constants.js        sectors, ladders, threat levels, the world's copy
  boot.js             moves pre-rebrand saves before the store loads
  lib/goals.js        pure goal maths: progress, pace, capacity, realism guard
  lib/saveFile.js     save validation, import/export, save migrations
  lib/legacyKeys.js   the only place that knows pre-rebrand names (for old saves)
  branding.test.js    fails the build if a borrowed name slips back in
  components/         one file per panel (HeroPanel, CaseFile, Beacon, GoalsTab, …)
```

## History

- **Phase 0 — Stabilise.** Local "nights" that end at 04:00, one Beacon a night,
  abandoning is a miss, terms locked at intake, crash-proof saves, WebP art.
- **Phase 1 — Cut the noise.** Thirteen features cut; one intake (Cmd+K and the
  Wiretap); one alert queue capped at six unsolicited alerts a night.
- **Phase 3 — Goal layer.** Up to 3 goals with WOOP setup and if-then plans,
  the Goals tab and strip, `@goal` linking, the realism guard and goal rewards.
  Design: `docs/superpowers/specs/2026-12-01-goal-layer-design.md`.
- **Phase 2 — Vigil.** The original world, the user-named alter ego and new
  progression art. Every stored id from older saves is migrated
  (`lib/legacyKeys.js`), and `branding.test.js` keeps the build clean.
  Design: `docs/superpowers/specs/2026-12-01-rebrand-design.md`.
