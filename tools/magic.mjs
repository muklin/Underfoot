// Writes the magical creature page.
//   node tools/magic.mjs     write docs/creatures/magical.md

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crText } from './creatures.mjs'
import { slug } from './creature-images.mjs'
import { magic } from './magic-data.mjs'
import { publicText } from './creature-public.mjs'

export const PAGE = fileURLToPath(new URL('../docs/creatures/magical.md', import.meta.url))
const XP = { 0: 10, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800 }
const SQUARES = { Tiny: 0.5, Small: 1, Medium: 1, Large: 2 }
export const KINDS = [['mephit', 'Mephits: nature, here to spoil a day'], ['golem', 'Golems: Old Bodkin\'s work'], ['mould', 'Fungi'], ['other', 'Others']]

export const squares = c => SQUARES[c.size]
export const experience = c => XP[c.cr]
const signed = n => (n < 0 ? `−${-n}` : `+${n}`)
const byRating = (a, b) => a.cr - b.cr || a.name.localeCompare(b.name)

function block(c) {
  const scores = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'].map((k, i) => `${k} ${c.abil[i]} (${signed(Math.floor((c.abil[i] - 10) / 2))})`)
  return [
    `### ${c.name}`,
    '',
    ...(c.art ? [] : [`<img src="images/token/${slug(c.name)}.webp" width="160" alt="">`, '']),
    `**Read aloud** ${publicText[c.name]}`,
    '',
    `**Why** ${c.why}`,
    '',
    `*${c.size} · rating ${crText(c.cr)} (${experience(c)} experience) · stats: ${c.base}*`,
    '',
    `**AC** ${c.ac} · **HP** ${c.hp} · **Speed** ${c.speed}${c.defences ? ` · ${c.defences}` : ''}`,
    '',
    scores.join(' · '),
    '',
    `**Has** ${c.features.join(', ')}`,
    '',
    `**Rooms** ${c.rooms}`,
    ...(c.note ? ['', `*${c.note}*`] : []),
    '',
  ].join('\n')
}

export function page() {
  const out = [
    '# Magical creatures',
    '',
    '*Written by `tools/magic.mjs`. Edit `tools/magic-data.mjs`, not this file. Draft. For the DM, not Players.*',
    '',
    'Free rules monsters under House names. Old Bodkin, the local magician, is *(proposed)*. Why magic works stays unexplained *(open, question 6)*.',
    'Full attack text is in the Foundry creature. Size follows the rules: one square is 10 mm. Everyday animals: `bestiary.md`. Mould hazards and plants: `flora.md`.',
    '',
    '## Index',
    '',
    '| Rating | Experience | Creature | Size | Squares | AC | HP | Rooms | Stats from |',
    '|---|---|---|---|---|---|---|---|---|',
  ]
  for (const c of [...magic].sort(byRating)) {
    out.push(`| ${crText(c.cr)} | ${experience(c)} | ${c.name} | ${c.size} | ${squares(c)} | ${c.ac} | ${c.hp} | ${c.rooms} | ${c.base} |`)
  }
  out.push('')
  for (const [kind, title] of KINDS) {
    out.push(`## ${title}`, '')
    for (const c of magic.filter(c => c.kind === kind)) out.push(block(c))
  }
  out.push('---', '', 'This work includes material from the System Reference Document 5.2 by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd, licensed under the Creative Commons Attribution 4.0 International License (https://creativecommons.org/licenses/by/4.0/legalcode).', '')
  return out.join('\n')
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  writeFileSync(PAGE, page())
  console.log(`${magic.length} creatures -> docs/creatures/magical.md`)
}
