// Writes the mould and plant page.
//   node tools/flora.mjs     write docs/creatures/flora.md

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { block, squares } from './creatures.mjs'
import { publicText } from './creature-public.mjs'
import { flora } from './flora-data.mjs'

export const PAGE = fileURLToPath(new URL('../docs/creatures/flora.md', import.meta.url))
const byRating = (a, b) => a.cr - b.cr || a.name.localeCompare(b.name)

function hazard(c) {
  return [
    `### ${c.name}`,
    '',
    `*Hazard · patch ${squares(c)} square${squares(c) > 1 ? 's' : ''} across*`,
    '',
    `**Read aloud** ${publicText[c.name]}`,
    '',
    ...[...c.traits, ...c.actions].map(([name, text]) => `- ***${name}.*** ${text}`),
    '',
    `**Rooms** ${c.rooms} · **Way out** ${c.way}`,
    '',
    `**Why** ${c.why}`,
    '',
  ].join('\n')
}

export function page() {
  const plants = flora.filter(c => !c.hazard).sort(byRating)
  return [
    '# Moulds and plants',
    '',
    '*Written by `tools/flora.mjs`. Edit `tools/flora-data.mjs`, not this file. Draft. For the DM, not Players.*',
    '',
    'The three mould hazards put the Dungeon Master\'s Guide numbers, from memory, in our words: check them against the book. Plant numbers are new. Walking and shrieking fungi: `magical.md`.',
    '',
    '## Mould hazards',
    '',
    ...flora.filter(c => c.hazard).map(hazard),
    '## Plants',
    '',
    ...plants.map(c => `${block(c)}\n**Why** ${c.why}\n`),
  ].join('\n')
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  writeFileSync(PAGE, page())
  console.log(`${flora.length} moulds and plants -> docs/creatures/flora.md`)
}
