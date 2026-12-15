// Makes the module's card data and card pictures from the card tables.
// node tools/build-module.mjs

import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOONS, THREATS } from './card-effects.mjs'
import { load } from './deck.mjs'
import { escape, roomName } from '../foundry-module/underfoot-cards/scripts/table.mjs'

const MODULE = fileURLToPath(new URL('../foundry-module/underfoot-cards/', import.meta.url))
const COLOURS = { boon: '#2f6b46', threat: '#8c2f26' }

export function wrap(text, width) {
  const lines = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1)
    if (last && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

export const fileName = key => `${key.replace(/[^a-z0-9-]+/gi, '-')}.svg`

// A hand: a card marked Keep goes in a Player's hand.
const handIcon = (x, y, colour) => `<g transform="translate(${x} ${y}) scale(0.9)" fill="${colour}">
<rect x="9" y="22" width="30" height="24" rx="9"/><rect x="9" y="8" width="7" height="26" rx="3.5"/>
<rect x="18" y="3" width="7" height="30" rx="3.5"/><rect x="27" y="5" width="7" height="28" rx="3.5"/>
<rect x="36" y="11" width="6" height="22" rx="3"/><rect x="0" y="26" width="7" height="17" rx="3.5" transform="rotate(-35 3 34)"/></g>`

// `modifier`: a Threat modifier (a hazard or event), whose card says so.
export function cardPicture(card, rooms, modifier = false) {
  const lines = (list, y, size, extra = '') => list.map((line, i) =>
    `<text x="250" y="${y + i * size * 1.3}" font-size="${size}" ${extra}>${escape(line)}</text>`).join('')
  const name = wrap(card.name, 18)
  const where = card.rooms.includes('any') ? []
    : wrap(card.rooms.map(r => rooms.has(r) ? roomName(r) : r).join(', '), 34)
  const [, when = '', rest = card.text] = card.text.match(/^\[(.+?)\]\s*(.*)$/) ?? []
  const nameEnd = 150 + name.length * 57
  return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="700" viewBox="0 0 500 700" font-family="Georgia, serif" text-anchor="middle">
<rect width="500" height="700" rx="28" fill="${COLOURS[card.side]}"/>
<rect x="18" y="18" width="464" height="664" rx="18" fill="#f4ecd8"/>
<g fill="${COLOURS[card.side]}">${lines([card.side === 'boon' ? 'BOON' : modifier ? 'THREAT MODIFIER' : 'THREAT'], 72, 26, `letter-spacing="${modifier ? 4 : 6}"`)}</g>
${when === 'Keep' ? handIcon(405, 36, COLOURS[card.side]) : ''}
<g fill="#241d14">${lines(name, 150, 44, 'font-weight="bold"')}${lines(where, nameEnd - 5, 22, 'opacity="0.7"')}
${lines(wrap(when, 30), 385, 28, 'font-style="italic"')}${lines(wrap(rest, 30), 385 + wrap(when, 30).length * 37 + 24, 28)}
${card.twinName ? lines(wrap(`Twin: ${card.twinName}`, 34), 655, 22) : ''}</g>
</svg>
`
}

export const backPicture = () => `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="700" viewBox="0 0 500 700" font-family="Georgia, serif" text-anchor="middle">
<rect width="500" height="700" rx="28" fill="#241d14"/>
<rect x="30" y="30" width="440" height="640" rx="16" fill="none" stroke="#c9a45c" stroke-width="4"/>
<text x="250" y="365" font-size="58" fill="#c9a45c" letter-spacing="4">Underfoot</text>
</svg>
`

export function moduleData({ rooms, cards }) {
  // What each Boon card is built from.
  const boons = new Map(BOONS.map(({ n, ...boon }) => [n, boon]))
  // Who and what a Threat brings.
  const threats = new Map(THREATS.map(({ n, ...threat }) => [n, threat]))
  return {
    rooms: Object.fromEntries(rooms),
    cards: cards.map(c => ({
      ...c, img: `modules/underfoot-cards/cards/${fileName(c.key)}`,
      ...(c.side === 'boon' && boons.has(c.number) ? { boon: boons.get(c.number) } : {}),
      ...(c.side === 'threat' && threats.has(c.number) ? { threat: threats.get(c.number) } : {}),
    })),
  }
}

function build() {
  const deck = load()
  if (deck.errors.length) throw new Error(`fix the card tables:\n  ${deck.errors.join('\n  ')}`)
  const pictures = resolve(MODULE, 'cards')
  mkdirSync(pictures, { recursive: true })
  mkdirSync(resolve(MODULE, 'data'), { recursive: true })
  // Pictures of cards no longer in the tables stay: a card in play may still show one.
  const wanted = new Set(deck.cards.map(c => fileName(c.key)))
  if (wanted.size !== deck.cards.length) throw new Error('two card ids give the same picture file name')
  const kinds = new Map(THREATS.map(({ n, kind }) => [n, kind]))
  for (const card of deck.cards) {
    const modifier = card.side === 'threat' && ['hazard', 'event'].includes(kinds.get(card.number))
    writeFileSync(resolve(pictures, fileName(card.key)), cardPicture(card, deck.rooms, modifier))
  }
  writeFileSync(resolve(pictures, 'back.svg'), backPicture())
  writeFileSync(resolve(MODULE, 'data/cards.json'), `${JSON.stringify(moduleData(deck), null, 1)}\n`)
  console.log(`${deck.cards.length} cards built into ${MODULE}`)
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  try {
    build()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
