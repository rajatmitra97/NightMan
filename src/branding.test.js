import { it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

/* The rebrand guard: no DC/Batman names anywhere that ships. Only
   src/lib/legacyKeys.js and *.legacy.test.js may name the old world,
   because migrating old saves needs the old ids. */
const ROOT = path.resolve(__dirname, '..')
const TERMS = [
  'batman', 'bruce', 'wayne', 'gotham', 'alfred', 'arkham', 'joker', 'riddler', 'mr\\. freeze', 'poison ivy',
  'bane', 'scarecrow', 'harvey', 'two-face', "ra's", 'lazarus', 'robin', 'nightwing', 'oracle', 'lucius',
  'batcomputer', 'bat-signal', 'batarang', 'batcave', 'dark knight', 'blackgate', 'crime alley',
  'league of shadows', 'cowl', 'batsuit', 'tumbler', 'long halloween',
  // deeper lore the first pass missed
  'deathstroke', 'kobra', 'gordon', 'selina', 'justice league', 'birds of prey', 'bat-family', 'joe chill',
  'park row', 'thompkins', 'batmobile', 'bat-pod', 'pennyworth', 'catwoman', 'penguin', 'commissioner',
  'greatest detective', 'world.s greatest', 'riddle me this', 'agent of chaos', 'demon.s head', 'breaker of bats',
  'iceberg lounge', 'applied sciences', 'tower of babel', 'gcpd', 'bridging vehicle', 'theatricality', 'bacta',
  'who you are underneath', 'why do we fall', 'hero we deserve', 'die a hero', 'what you do, that defines',
  // found by the final review
  'ghul', 'bats', 'haha', 'hahaha', 'manor', 'bat mode', 'billionaire playboy', 'the pit demands', '🦇',
]
// whole words only: "robin" must not match "robins" or "Robinson"; camelCase parts count as words
const RE = new RegExp(`(?<![a-z])(${TERMS.join('|')})(?![a-z])`, 'i')
const EXEMPT = (p) => /legacyKeys\.js$|\.legacy\.test\.js$|branding\.test\.js$/.test(p)

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

// unescape \' (so a source string like 'RA\'S' is checked as RA'S) and
// split camelCase (so "harveyDeal" is checked as "harvey Deal")
const words = (line) => line.replace(/\\'/g, "'").replace(/([a-z])([A-Z])/g, '$1 $2')

function hitsIn(file) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/')
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, i) => {
      const m = words(line).match(RE)
      return m ? [`${rel}:${i + 1} ${m[1]}`] : []
    })
}

it('no DC names ship in source, config or docs-for-users', () => {
  const files = [
    ...walk(path.join(ROOT, 'src')).filter((p) => /\.(js|jsx|css)$/.test(p) && !EXEMPT(p)),
    ...['index.html', 'package.json', 'tailwind.config.js', 'README.md', 'public/assets/README.txt'].map((f) => path.join(ROOT, f)),
  ].filter((p) => fs.existsSync(p))
  const hits = files.flatMap(hitsIn)
  expect(hits, hits.slice(0, 60).join('\n')).toEqual([])
})

it('no DC names in shipped asset file names', () => {
  const bad = walk(path.join(ROOT, 'public'))
    .map((p) => path.relative(ROOT, p).replace(/\\/g, '/'))
    .filter((p) => RE.test(words(p.replace(/[-_./]/g, ' '))))
  expect(bad).toEqual([])
})

it('ships as Vigil', () => {
  expect(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).name).toBe('vigil')
  expect(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')).toContain('<title>Vigil</title>')
})
