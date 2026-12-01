# Rebrand — Design (Phase 2)

**Date:** 2026-12-01
**Status:** Draft, awaiting approval
**Branch:** `phase-2-rebrand`, stacked on `phase-3-goal-layer` (PR #3)

## Intent — why this exists

The app is built on Batman: names, villains, places, quotes, a bat-emblem
intro and progression art showing the Batsuit and a Tumbler-style vehicle.
All of this is DC intellectual property, so the app can't be shipped or
shared as it is. The core idea is not protected and is worth keeping: a
person training themselves into a disciplined alter ego, built on the
"Batman effect" (self-distancing through an admired alter ego). This phase
replaces every DC element with an original world and lets each user name
their own alter ego, which is also stronger psychology.

## Goals

1. **No DC IP anywhere the user can see or that ships.** That covers names,
   places, villains, gadgets, quotes, art, the page title, the package name
   and the homepage.
2. **Hybrid identity (the user's choice):**
   - The **world is fixed and original**: the product name Vigil, a city,
     a mentor called the Keeper, and named obstacles.
   - The **user names their own alter ego** and picks an emblem and an
     accent colour.
3. **Progression art shows places and objects, never a costumed figure.**
   The city, the lair, the training gear and the vehicle grow stronger
   across 5 tiers.
4. **Existing saves carry over** with nothing lost. Internal keys that
   carry DC words are renamed through a save migration.
5. **The psychology and mechanics are unchanged.** This is a rename and
   re-skin, not a rebalance.

## Non-goals

- Any change to rules, XP, penalties or goals (Phase 5 rebalances penalties).
- Renaming the GitHub repo "WayneEnterprise". Only the user can do that, so
  `homepage` gets updated once they have.
- New features beyond the alter-ego onboarding step.

## Anti-goals

- New names or art that are near-copies of DC elements: bat shapes, a
  caped silhouette, a Tumbler-like vehicle, "Dark Knight"-style titles.
- A save that loads blank or loses progress after the update.
- An onboarding step that blocks existing users. It must be skippable,
  with defaults.
- Art spend over **55 credits** without asking again.

## Constraints

- React 18 + Vite + Zustand (`persist`), Tailwind and Framer Motion. Vitest
  has 75 passing tests.
- The persist key `wayneOSv3` holds every user's save, and `normalizeState`
  in `src/lib/saveFile.js` is the single path for loading and importing.
- Art lives in `public/assets/{empire,machine,body}/level-{1..5}.webp` and
  composes in `BatPanel.jsx` as backdrop + two foreground layers.
- Image generation goes through the connected Higgsfield tool
  (`gpt_image_2_6`): about 2 credits per final image (high, 2k) and 0.75 per
  draft (low, 1k). The balance is 2,512.91 credits.

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| One fixed original hero | Simplest and one art set, but the hero isn't the user's | Rejected |
| Fully user-made alter ego | Strongest self-relevance, but there's no world and all art must be abstract | Rejected |
| **Hybrid**: fixed original world, user-named alter ego | Keeps a world with atmosphere and makes the hero personal. Art shows places and objects | **Chosen by user** |

For art, the options were AI-generated (chosen by the user), code-drawn
SVG, or placeholders.

For the build, Claude chose a single name map plus a renaming of internal
keys with a save migration, rather than changing only what's visible. This
avoids DC words in stored data and in code that later phases will read.

## Design

### Product name and world (Claude's proposal, user may swap)

- **Product:** **Vigil** (a watch kept through the night). The page title
  is "Vigil", the package is `vigil`, and the footer line becomes "Become
  who you're training to be."
- **City:** **Ashmoor**.
- **Mentor:** **the Keeper**, shown as an old brass lantern, not a person.

### Name map (on-screen)

| Now | New | Notes |
|---|---|---|
| WAYNE OS / Dark Knight Protocol | VIGIL | title, top bar, footer, intro |
| Bruce Wayne / Batman modes, Cowl toggle | The Day Self / The Mask, Mask toggle | `mode: 'wayne'/'batman'` → `'day'/'mask'` |
| Alfred, Oracle | the Keeper | toasts, briefing, chrono alerts |
| Ra's al Ghul | the Shadow | mocking/praise voice |
| Joker / Joker Chaos | Entropy | penalties |
| Harvey's Deal / Two-Face | the Wager | streak-break bet |
| Riddler · Mr. Freeze · Poison Ivy · Bane | the Fog · the Frost · the Lure · the Weight | keys `riddler/freeze/ivy/bane` → `fog/frost/lure/weight` |
| Mutations Freeze · Riddler · Scarecrow | Frost · Fog · Dread | |
| Weekly bosses Bane · Joker · Ra's · Freeze · Scarecrow | the Weight · Entropy · the Shadow · the Frost · Dread | |
| Gotham | Ashmoor | |
| Arkham (wing, threat, tab) | the Ward / "Critical" threat | `THREAT.ARKHAM` key stays (internal word, not DC-specific); label changes |
| Bat-Signal | the Beacon | |
| Batcomputer | the Archive | tab id `batcomputer` → `archive` |
| The Cave / Batcave | the Lair | tab id `cave` → `lair` |
| Detective Vision / Detective Board | Deep Watch | |
| Lazarus Pit | Second Dawn | |
| Lucius Fox / Applied Sciences | the Workshop | |
| GCPD Dispatch Grid | the Watch Grid | |
| Wayne Journal | the Journal | |
| The Long Halloween | the Long Watch | |
| Wayne Coins (WC) | Marks (MK) | |
| Gadgets: Batarang, Tumbler, Memory-Cloth Cape, Detective Optics | Throwing Star, Night Rider, Glide Cloak, Field Optics | grapnel, smoke, gel and EMP stay |
| Blackgate, Crime Alley, League of Shadows | dropped from copy | |
| Stages: Boy in the Alley → … → BATMAN | the Witness · the Wanderer · the Apprentice · the Returned · the Watchman · the Sentinel · the Legend · *[alter-ego name]* | the last stage is the user's own name |

Every on-screen string comes from `src/constants.js` or the component's own
copy. The builder replaces all of it. A **lint test** fails the build if any
DC term from a fixed denylist appears in `src/`, `index.html`, `package.json`
or `public/` file names. The denylist excludes the migration code that must
read the old keys.

### Alter-ego onboarding

- A new persisted `identity: { name, emblem, accent }`. The defaults are
  `{ name: 'The Sentinel', emblem: 'lantern', accent: <current accent> }`.
- **First run, or the first load after this update:** a single-screen modal
  "Who are you training to become?" with:
  - a name field (2–24 characters);
  - **6 emblems** (code-drawn SVG, original: lantern, keystone, compass star,
    owl eye, crescent, hawk feather);
  - **5 accent colours**;
  - "Skip, use defaults".
  It can be changed later in the Lair.
- The identity shows in the top bar, the hero panel header, the intro (the
  emblem replaces the bat head) and the final stage codename.
- The emblem is tinted with the accent. The rest of the theme keeps its
  current palette.

### Art (AI-generated, budget cap 55 credits)

- **Style:** dark, cinematic, rain-soaked, rust-and-teal palette matching
  the current UI. Places and objects only: no people, no masks, no capes, no
  bat or wing shapes, no armoured supercars.
- **15 progression images, 5 tiers each, keeping the file paths** so the
  composition code changes little:
  - `empire` → **Ashmoor skyline from the lair window**, from a derelict
    rooftop to a lit, rebuilt city (16:9 backdrop).
  - `machine` → **the vehicle**, from a rusted courier motorcycle to a
    sleek, armoured but plainly road-legal touring bike (transparent PNG).
  - `body` → **the training rig**, from a lone heavy bag to a full rig with
    rings, a pull-up bar and weights (transparent PNG).
- **The Keeper avatar:** a brass lantern (1:1). **Boss art:** an abstract
  storm-shadow silhouette (1:1, transparent).
- **Process:**
  1. Make 3 low-quality style drafts (about 2.25 credits) and show them to
     the user.
  2. On their OK, generate the 17 finals at high quality (about 34 credits).
  3. Up to 8 re-rolls are allowed.
  4. Stop and ask before going past 55 credits.
- Images are converted to WebP (the project already does this; the
  originals go to `/art-source`).
- Old DC art is deleted from `public/assets`, `/art-source` and git going
  forward. It stays in git history, so it is noted as a follow-up for the
  user if they want history rewritten.

### Internal keys and migration (persist version 4)

- **Storage key:** `wayneOSv3` → `vigil`.
  - On load, if `vigil` is empty and `wayneOSv3` exists, read it, migrate
    it, write it to `vigil`, and keep `wayneOSv3` as a one-time backup.
  - The pre-import key is renamed the same way.
- **In `normalizeState`:**
  - `mode`: `wayne` → `day`, `batman` → `mask`.
  - `rogueStats` keys → `fog/frost/lure/weight`.
  - Closed tasks' `rogue` values are remapped the same way.
  - Goal `obstacle.cause` values are remapped the same way.
  - Mutation ids are remapped.
  - Boss ids are remapped.
  - `activeTab` `cave` → `lair`, `batcomputer` → `archive`, `arkham` → `ward`.
  - `gadgets` ids `batarang` → `star`, `tumbler` → `rider`, `cape` → `cloak`,
    `optics` → `optics`.
  - `identity` gets its default if it's missing, with
    `onboarded: false` so the modal shows once.
- Imports of old save files take the same path. Export uses the new key and
  name.
- Component files with DC names are renamed, for example
  `BatPanel.jsx` → `HeroPanel.jsx` and `AlfredToaster.jsx` → `KeeperToaster.jsx`.

## Settled after builder review *(Claude's calls)*

1. **Versions and the old-key copy.**
   - Bump the zustand persist `version` to 4. The save-schema field
     `version` becomes 5.
   - The one-time copy from `wayneOSv3` happens in a tiny
     `src/lib/legacyKeys.js`, called from `main.jsx` **before** the store
     module is imported. It does this:
     - If `vigil` is empty and `wayneOSv3` exists, copy the raw value to
       `vigil`.
     - Leave `wayneOSv3` as a backup, then delete it after the first
       successful hydrate under `vigil`. That keeps no DC-named key
       long-term.
     - Do the same for `-preimport` → `vigil-preimport` and
       `-crashbackup` → `vigil-crashbackup`.
   - The crash handler's `SAVE_KEY` and `CRASH_KEY` are renamed to match.
2. **Denylist and exemptions.**
   - The denylist lives in `src/lib/legacyKeys.test.js`, and it's the done
     criterion. It is case-insensitive whole-word matching on: batman,
     bruce, wayne, gotham, alfred, arkham, joker, riddler, "mr. freeze",
     poison ivy, bane, scarecrow, harvey, two-face, ra's, lazarus, robin,
     nightwing, oracle, lucius, batcomputer, bat-signal, batarang,
     batcave, "dark knight", blackgate, "crime alley", "league of
     shadows", cowl, batsuit, tumbler, "long halloween".
   - Only `src/lib/legacyKeys.js` and test fixtures named `*.legacy.test.js`
     may contain these words.
3. **Scope.**
   - Rename Tailwind tokens, CSS classes and animations too (for example
     `wayne-*`, `batblue`, `*-arkham`, `arkham-pulse`).
   - Rewrite `README.md` as Vigil's README.
   - Delete `archive/` and the DC images in `art-source/`.
   - The specs and plans in `docs/` stay as written history. The lint
     doesn't scan `docs/`.
4. **Arkham is renamed everywhere.**
   - `THREAT.ARKHAM` → `THREAT.CRITICAL`, labelled "Critical".
   - The `!arkham` token becomes `!critical`, with `!crit` as an alias.
   - The CaseFile filter becomes `critical`.
   - Stored task and closed-task `threat` values are migrated
     `ARKHAM` → `CRITICAL`.
   - `completionLog[].arkham` → `critical`.
5. **Id maps.** These are three separate namespaces, never mixed:
   - **rogue / obstacle cause:** `riddler→fog`, `freeze→frost`, `ivy→lure`,
     `bane→weight`.
   - **mutation:** `freeze→frost`, `riddler→fog`, `scarecrow→dread`.
   - **boss:** `bane→weight`, `joker→entropy`, `ras→shadow`,
     `freeze→frost`, `scarecrow→dread`.
   - **gadget:** `batarang→star`, `tumbler→rider`, `cape→cloak`;
     `optics` keeps its id with the new name.
   - **research:** `track-piano` keeps its id, renamed to "Night Nocturne".
6. **Onboarding.**
   - New users and migrated users both start with `onboarded: false`.
   - "Skip" writes the defaults with `onboarded: true`.
   - The default name is **"The Vigilant"**, so it doesn't collide with
     the stage names.
   - The stage-8 codename is `identity.name`.
7. **Art.**
   - The 15 progression files replace the old ones in place at the same
     paths, as `.webp`. Transparent layers stay transparent WebP.
   - New paths: `assets/keeper.webp` (replacing `alfred-avatar.png`) and
     `assets/boss-shadow.webp` (replacing `boss-silhouette.png`).
   - `batman-head.webp` is removed, and the intro draws the SVG emblem.
   - Code comes first and art comes last. The plan blocks once, after the
     3 drafts, for the user's OK.
8. **Tests:** existing tests are updated in place to the new keys and names.
   Old-save fixtures move to `*.legacy.test.js`.

## Left to the builder

- Exact wording of individual lines, as long as each is neutral, original
  and in the existing terse tone.
- The SVG drawing of the 6 emblems.
- The exact image prompts within the style rules above.
- The order of commits.

## User actions (outside the code)

- Rename the GitHub repo (it's "WayneEnterprise" now). After that, set
  `homepage` in `package.json`.
- Optionally rewrite git history to drop the old DC art.
