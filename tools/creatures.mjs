// Creature rating check and bestiary writer.
//   node tools/creatures.mjs                              write docs/creatures/bestiary.md
//   node tools/creatures.mjs rate <hp> <ac> <attack> <damage>
// Method: docs/creatures/rating.md

import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { creatures } from './creature-data.mjs'
import { publicText } from './creature-public.mjs'

export { creatures }

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const BESTIARY = resolve(ROOT, 'docs/creatures/bestiary.md')

// Medians of the System Reference Document 5.2 monsters at each rating.
export const RATINGS = [0, 0.125, 0.25, 0.5, 1, 2, 3, 4]
const BENCH = {
  hp: [3, 9, 13, 21, 26, 45, 65, 76],
  ac: [11.5, 12, 12, 12, 13, 13, 15, 15],
  attack: [2, 4, 4, 4, 5, 5, 5, 5],
  damage: [1, 4, 6, 7, 10, 14, 21, 27],
}
const PER_POINT = 0.2 // rating steps per point of AC or attack bonus off the median
const XP = { 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100 }
const DIE = { Tiny: 4, Small: 6, Medium: 8, Large: 10, Huge: 12 }
const ABILITIES = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']

// Value -> fractional rating step along a rising table.
function stepOf(value, table) {
  if (value <= table[0]) return 0
  let i = 1
  while (i < table.length - 1 && value > table[i]) i++
  return i - 1 + (value - table[i - 1]) / (table[i] - table[i - 1])
}

// Fractional rating step -> table value.
function valueAt(table, step) {
  const s = Math.max(0, Math.min(table.length - 1, step))
  const i = Math.min(table.length - 2, Math.floor(s))
  return table[i] + (table[i + 1] - table[i]) * (s - i)
}

export function rate({ hp, ac, attack, damage }) {
  const tough = stepOf(hp, BENCH.hp)
  const hurt = stepOf(damage, BENCH.damage)
  const defence = tough + (ac - valueAt(BENCH.ac, tough)) * PER_POINT
  const offence = hurt + (attack - valueAt(BENCH.attack, hurt)) * PER_POINT
  const step = Math.max(0, Math.min(RATINGS.length - 1, Math.round((defence + offence) / 2)))
  return { defence, offence, step, cr: RATINGS[step] }
}

export const mod = score => Math.floor((score - 10) / 2)
export const abilities = c => c.abil.split(' ').map(Number)
export const hitPoints = c => Math.floor(c.hd * (DIE[c.build] + 1) / 2 + c.hd * mod(abilities(c)[2]))

// One square is 10 mm (docs/adr/0002). Longest body in mm for each size.
const BY_LENGTH = [[5, 'Tiny'], [8, 'Small'], [14, 'Medium'], [24, 'Large'], [34, 'Huge'], [Infinity, 'Gargantuan']]
export const trueSize = mm => BY_LENGTH.find(([longest]) => mm <= longest)[1]
// A swarm's size is the ground it covers; its members take their true size.
export const sizeOf = c => (c.swarm ? c.build : trueSize(c.mm))
const TOKEN = { Tiny: 0.5, Small: 1, Medium: 1, Large: 2, Huge: 3, Gargantuan: 4 }
// Squares along one side of the token.
export const squares = c => (!c.swarm && sizeOf(c) === 'Gargantuan' ? Math.round(c.mm / 10) : TOKEN[sizeOf(c)])
export const rateCreature = c => rate({ hp: hitPoints(c), ac: c.ac, attack: c.atk, damage: c.dpr })

const FRACTIONS = { 0.125: '⅛', 0.25: '¼', 0.5: '½' }
export const crText = cr => FRACTIONS[cr] ?? String(cr)
const signed = n => (n < 0 ? `−${-n}` : `+${n}`)
export const sizeText = c => (c.swarm ? `${sizeOf(c)} swarm of ${trueSize(c.mm)} beasts` : `${sizeOf(c)} ${c.creatureType ?? 'beast'}`)
export const lengthText = c => {
  const across = squares(c)
  const count = across === 0.5 ? 'half a square' : `${across} square${across > 1 ? 's' : ''}`
  return `${c.mm} mm · ${count}${c.swarm ? ' across the swarm' : ''}`
}

function hitDice(c) {
  const bonus = c.hd * mod(abilities(c)[2])
  const tail = bonus ? ` ${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)}` : ''
  return `${c.hd}d${DIE[c.build]}${tail}`
}

export function block(c) {
  const scores = abilities(c)
  const perception = c.skills?.Perception ?? mod(scores[4])
  const out = [`### ${c.name} · rating ${crText(c.cr)}`, '']
  const from = c.from ? ` · from ${c.from[0]} (${c.from[1]})` : ''
  out.push(`*${sizeText(c)} · real body ${lengthText(c)}${from}*`, '')
  out.push(`**Read aloud** ${publicText[c.name]}`, '')
  if (c.look) out.push(`**Look** ${c.look}`, '')
  out.push(`**AC** ${c.ac} · **HP** ${hitPoints(c)} (${hitDice(c)}) · **Initiative** ${signed(mod(scores[1]))} · **Speed** ${c.speed}`, '')
  out.push(`| ${ABILITIES.join(' | ')} |`, `|${' --- |'.repeat(6)}`)
  out.push(`| ${scores.map(s => `${s} (${signed(mod(s))})`).join(' | ')} |`, '')
  if (c.skills) out.push(`**Skills** ${Object.entries(c.skills).map(([k, v]) => `${k} ${signed(v)}`).join(', ')}  `)
  if (c.res) out.push(`**Resistances** ${c.res}  `)
  if (c.cond) out.push(`**Condition immunities** ${c.cond}  `)
  out.push(`**Senses** ${c.senses ? `${c.senses}, ` : ''}passive Perception ${10 + perception} · **Experience** ${XP[c.cr]} · **Proficiency** +2`, '')
  for (const [title, list] of [['', c.traits], ['Actions', c.actions], ['Bonus actions', c.bonus], ['Reactions', c.reactions]]) {
    if (!list) continue
    if (title) out.push(`**${title}**`, '')
    for (const [name, text] of list) out.push(`- ***${name}.*** ${text}`)
    out.push('')
  }
  out.push(`**Rooms** ${c.rooms} · **Way out** ${c.way}`)
  if (c.changed) out.push('', `*Changed from source:* ${c.changed}.`)
  if (c.synergy) out.push('', `> **Synergy with ${c.synergy[0]}.** ${c.synergy[1]}`)
  out.push('')
  return out.join('\n')
}

const byRating = (a, b) => a.cr - b.cr || a.name.localeCompare(b.name)
export const GROUPS = [['weta', 'Wētā'], ['bee', 'Bees and wasps'], ['spider', 'Spiders'], ['lizard', 'Geckos'], ['mouse', 'Mice'], ['rat', 'Rats'], ['bird', 'Birds'], ['other', 'Everything else']]

export function bestiary() {
  const out = [
    '# Bestiary',
    '',
    '*Written by `tools/creatures.mjs`. Edit `tools/creature-data.mjs`, not this file. Draft. For the DM, not Players.*',
    '',
    'Creatures of a house in Wellington, New Zealand, and its garden. Magical creatures: `magical.md`.',
    'Size is true: one square is 10 mm of real body (`docs/adr/0002-folk-10mm-one-square-10mm.md`). Hit Points, armour and attacks are tuned apart from size.',
    'Rats here are young ones; a grown rat has no block. The largest creatures are rated 3 or 4; grown geckos, mice, rats and birds are for fleeing or trapping *(open, question 2)*. Wall space is a proposed place *(open, question 3)*.',
    'Saving throws are written as the number to meet. Ratings: `rating.md`. Worm and wood-eater hooks: `neighbours.md`.',
    '',
    '## Index',
    '',
    '| Rating | Creature | Size | Squares | Rooms | From |',
    '|---|---|---|---|---|---|',
  ]
  for (const c of [...creatures].sort(byRating)) {
    out.push(`| ${crText(c.cr)} | ${c.name} | ${sizeOf(c)}${c.swarm ? ' swarm' : ''} | ${squares(c)} | ${c.rooms} | ${c.from?.[0] ?? 'new'} |`)
  }
  out.push('', '## Synergies', '')
  for (const c of [...creatures].sort(byRating).filter(c => c.synergy)) out.push(`- **${c.name} and ${c.synergy[0]}.** ${c.synergy[1]}`)
  out.push('')
  for (const [group, title] of GROUPS) {
    out.push(`## ${title}`, '')
    for (const c of creatures.filter(c => c.group === group).sort(byRating)) out.push(block(c))
  }
  out.push('---', '', 'This work includes material from the System Reference Document 5.2 by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd, licensed under the Creative Commons Attribution 4.0 International License (https://creativecommons.org/licenses/by/4.0/legalcode). Stat blocks marked "from" are adapted from it.', '')
  return out.join('\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2)
  if (command === 'rate') {
    const [hp, ac, attack, damage] = args.map(Number)
    if ([hp, ac, attack, damage].some(n => !Number.isFinite(n))) {
      console.error('usage: node tools/creatures.mjs rate <hp> <ac> <attack> <damage>')
      process.exit(1)
    }
    const r = rate({ hp, ac, attack, damage })
    console.log(`rating ${crText(r.cr)}  (defence step ${r.defence.toFixed(2)}, offence step ${r.offence.toFixed(2)})`)
  } else {
    mkdirSync(resolve(ROOT, 'docs/creatures'), { recursive: true })
    writeFileSync(BESTIARY, bestiary())
    console.log(`${creatures.length} creatures -> docs/creatures/bestiary.md`)
  }
}
