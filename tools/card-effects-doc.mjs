// Writes docs/deck/effects.md from tools/card-effects.mjs and the card tables.
// node tools/card-effects-doc.mjs

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { BOONS, THREATS } from './card-effects.mjs'
import { load } from './deck.mjs'

const OUT = fileURLToPath(new URL('../docs/deck/effects.md', import.meta.url))
const bar = text => text.replace(/\|/g, '\\|')

export function effectsDoc(cards = load().cards) {
  const byNumber = new Map(cards.map(c => [c.number, c]))
  const mark = card => card.text.match(/^\[(.+?)\]/)?.[1].replace(/ .*/, '') ?? ''
  const boons = BOONS.map(b => {
    const card = byNumber.get(b.n)
    return `| ${card.name} | ${mark(card)} | ${b.kind}, ${b.rarity} | ${b.price} | ${bar(b.effect)} |`
  })
  const threats = THREATS.map(t => {
    const card = byNumber.get(t.n)
    return `| ${card.name} | ${mark(card)} | ${t.kind} | ${t.who.join(', ')} | ${bar(t.effect)} |`
  })
  const missing = [...new Set(THREATS.flatMap(t => t.who).filter(w => w.endsWith('*')).map(w => w.slice(0, -1)))]
  return `# Card effects

*Draft, for review.* What each card does in the D&D 5.5e rules. A Boon is an item: **Price** is in Shells (the rules' gold). A Threat names the creatures that take part. Saving throw DC 13, trap damage 2d10 ("Dangerous") or 4d10 ("Deadly").

A **Keep** Boon is played out of a Player's hand to create its item and give it to a character. A **When** card goes off at the moment it names. Source: \`tools/card-effects.mjs\`; this file is written from it (\`node tools/card-effects-doc.mjs\`). The Boons are Foundry items (\`node tools/foundry-boons.mjs\`).

## Boons (items)

| Card | Mark | Item | Price | Effect |
|---|---|---|---|---|
${boons.join('\n')}

## Threats

| Card | Mark | Kind | Creatures | Effect |
|---|---|---|---|---|
${threats.join('\n')}

## Stat blocks still to write

${missing.map(name => `- ${name}`).join('\n')}

The other creatures are in \`docs/creatures/\` or are published 2024 stat blocks (Bandit, Bandit Captain, Scout, Spy, Guard, Noble, Veteran, Acolyte, Cult Fanatic, Druid, Doppelganger, Animated Armor, Specter, Thug, Priest, Peg Doll).
`
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase()) {
  writeFileSync(OUT, effectsDoc())
  console.log(`written ${OUT}`)
}
