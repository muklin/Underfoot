// Threat and boon cards: reads the Deck, builds the Encounter stack, draws by seed.
// Rules: docs/deck/rules.md

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { eligible } from '../foundry-module/underfoot-cards/scripts/table.mjs'

export { eligible }

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const FILES = {
  rooms: 'docs/world/rooms.md',
  library: 'docs/deck/library.md',
  pairs: 'docs/sessions/pairs.md',
  log: 'docs/sessions/deck-log.json',
}

// Rows of every markdown table, keyed by header. `_bad` marks a wrong cell count.
export function parseTables(text) {
  const rows = []
  let head = null
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) { head = null; continue }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
    if (!head) head = cells
    else if (!cells.every(c => /^:?-+:?$/.test(c))) {
      const row = Object.fromEntries(head.map((h, i) => [h, cells[i] ?? '']))
      if (cells.length !== head.length) row._bad = true
      rows.push(row)
    }
  }
  return rows
}

const slug = name => name.trim().toLowerCase().replace(/\s+/g, '-')

// Room key -> tags, from each `## Room` section that has a Tags entry.
export function parseRooms(text) {
  const rooms = new Map()
  for (const section of text.split(/^## /m).slice(1)) {
    const tags = section.match(/\*\*Tags\*\* (.+)/)
    if (tags) rooms.set(slug(section.split(/\r?\n/)[0]), tags[1].split(',').map(t => t.trim()))
  }
  return rooms
}

// A card cell: **Name**<br><sub>rooms</sub><br>text. No small line means anywhere.
export function parseCard(cell) {
  const NAME = /\*\*(.+?)\*\*/, SMALL = /<sub>(.*?)<\/sub>/
  const rooms = (cell.match(SMALL)?.[1] ?? '').split(',').map(slug).filter(Boolean)
  return {
    name: cell.match(NAME)?.[1].trim() ?? '',
    rooms: rooms.length ? rooms : ['any'],
    text: cell.replace(NAME, '').replace(SMALL, '').replace(/<br\s*\/?>/g, ' ').replace(/\s+/g, ' ').trim(),
  }
}

// How a picked name is matched to a card. Accents are ignored.
const plain = name => slug(name.normalize('NFD').replace(/\p{M}/gu, '').replace(/\*/g, '').replace(/’/g, "'"))

// The Deck: every card. A table's `boon` or `threat` column says which side a row is.
// A Boon and a Threat may share an id. `no` is a card's number, `twin` the linked card's number.
export function buildDeck({ rooms, library }) {
  const cards = [], errors = [], keys = new Set(), names = new Set(), numbers = new Map()
  const known = new Set(['any', ...rooms.keys(), ...[...rooms.values()].flat()])

  for (const row of library) {
    const bad = problem => errors.push(`card "${row.id || '?'}": ${problem}`)
    const sides = ['boon', 'threat'].filter(side => side in row)
    if (row._bad) bad('wrong number of cells')
    if (!row.id) bad('no id')
    if (!sides.length) bad('no boon or threat column')
    for (const side of sides) {
      const key = `${row.id}:${side}`
      if (row.id && keys.has(key)) bad('id used twice')
      keys.add(key)
      const card = { key, side, ...parseCard(row[side]) }
      if (!card.name) bad(`no ${side} name`)
      else if (names.has(plain(card.name))) bad(`name "${card.name}" used twice`)
      names.add(plain(card.name))
      if (!card.text) bad(`no ${side} text`)
      for (const r of card.rooms) if (!known.has(r)) bad(`unknown room or tag "${r}"`)
      if ('no' in row) {
        card.number = Number(row.no)
        if (!Number.isInteger(card.number) || card.number < 1) bad('no card number')
        else if (numbers.has(card.number)) bad(`number ${card.number} used twice`)
        numbers.set(card.number, card)
        if (row.twin) card.twin = Number(row.twin)
      }
      cards.push(card)
    }
  }
  for (const card of cards) {
    if (!('twin' in card)) continue
    const other = numbers.get(card.twin)
    if (!other || other.twin !== card.number || other.side === card.side) {
      errors.push(`card "${card.name}": twin ${card.twin} must be the other side and point back`)
    } else {
      card.twinName = other.name
    }
  }
  return { cards, errors }
}

// The Encounter stack: the starting Threats and every accepted Pair, one of each card.
// Stack cards never carry a Player's name, so nothing downstream can show one.
export function buildStack({ cards, picks = [], start = [] }) {
  const stack = [], errors = [], waiting = []

  for (const key of start) {
    const card = cards.find(c => c.key === key)
    if (card) stack.push(card)
    else errors.push(`starting Threat "${key}" is not in the Deck`)
  }

  for (const row of picks) {
    if (!Object.values(row).some(Boolean)) continue
    const who = row.player || '?'
    const problems = []
    if (row._bad) problems.push('wrong number of cells')
    if (!row.player) problems.push('no player')
    const pair = ['boon', 'threat'].map(side => {
      const name = row[side] ?? ''
      const card = cards.find(c => c.side === side && plain(c.name) === plain(name))
      if (!card) problems.push(`"${name}" is not a ${side} card in the Deck`)
      return card
    })
    const accepted = (row.level ?? '').toLowerCase() === 'yes'
    if (!problems.length && accepted) {
      for (const card of pair) {
        if (stack.includes(card)) problems.push(`${card.name} is already in the Encounter stack`)
      }
    }
    if (problems.length) errors.push(...problems.map(p => `pick by ${who}: ${p}`))
    else if (accepted) stack.push(...pair)
    else waiting.push(`${who} (${pair.map(c => c.name).join(' + ')})`)
  }
  return { stack, errors, waiting }
}

// Each card's place comes from its own hash, so adding a card leaves the others in order.
function shuffled(cards, salt) {
  const place = c => createHash('sha256').update(`${salt}/${c.key}`).digest('hex')
  return cards
    .map(c => [place(c), c])
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, c]) => c)
}

// One random Threat per Player, from the Threat cards not already in the stack.
export function startingThreats({ cards, stack = [], seed, players }) {
  if (!seed) throw new Error('the starting draw needs a seed')
  if (!Number.isInteger(players) || players < 1) throw new Error('--players must be 1 or more')
  const free = cards.filter(c => c.side === 'threat' && !stack.includes(c))
  if (free.length < players) throw new Error('not enough Threat cards in the Deck')
  return shuffled(free, `${seed}/start`).slice(0, players)
}

export function draw({ stack, rooms, room, seed, month, drawn = [], count = 1 }) {
  if (!seed || !month) throw new Error('a draw needs a seed and a month')
  const fits = eligible(stack, rooms, room).filter(c => !drawn.includes(c.key))
  return shuffled(fits, `${seed}/${month}`).slice(0, count)
}

const read = file => readFileSync(resolve(ROOT, file), 'utf8')

export function load() {
  const rooms = parseRooms(read(FILES.rooms))
  const deck = buildDeck({ rooms, library: parseTables(read(FILES.library)) })
  return { rooms, picks: parseTables(read(FILES.pairs)), ...deck }
}

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].replace(/^--/, '')
    if (name === 'dry') args[name] = true
    else args[name] = argv[++i]
  }
  return args
}

function fail(errors) {
  if (errors.length) throw new Error(`fix the card tables:\n  ${errors.join('\n  ')}`)
}

function main([command, ...rest]) {
  const args = parseArgs(rest)
  const { rooms, picks, cards, errors } = load()
  fail(errors)

  const path = resolve(ROOT, FILES.log)
  const log = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
  const save = () => writeFileSync(path, `${JSON.stringify(log, null, 2)}\n`)
  const built = buildStack({ cards, picks, start: log.start })
  fail(built.errors)
  const { stack, waiting } = built

  const show = hand => {
    for (const c of hand) {
      const twin = c.twin ? `  Twin #${c.twin}` : ''
      console.log(`#${c.number} ${c.side.toUpperCase()}: ${c.name}  (${c.rooms.join(', ')})${twin}\n${c.text}\n`)
    }
  }

  if (command === 'check') {
    const count = (list, side) => list.filter(c => c.side === side).length
    const total = list => `${count(list, 'boon')} Boon, ${count(list, 'threat')} Threat`
    console.log(`Deck: ${total(cards)}`)
    console.log(`Encounter stack: ${total(stack)}, with ${log.start?.length ?? 0} starting Threats`)
    if (waiting.length) console.log(`Waiting for level check: ${waiting.join(', ')}`)
    console.log('\n                    Deck          Stack\nRoom              Boon  Threat  Boon  Threat')
    for (const room of rooms.keys()) {
      const cells = [cards, stack].map(list => {
        const fits = eligible(list, rooms, room)
        return `${String(count(fits, 'boon')).padStart(4)}${String(count(fits, 'threat')).padStart(8)}`
      })
      console.log(`${room.padEnd(18)}${cells.join('  ')}`)
    }
    return
  }

  if (command === 'start') {
    // Drawn once. A growing Deck must not change them.
    if (log.start) {
      console.log('Starting Threats, already drawn:\n')
      return show(stack.slice(0, log.start.length))
    }
    const hand = startingThreats({ cards, stack, seed: args.seed, players: Number(args.players) })
    show(hand)
    if (args.dry) return
    log.start = hand.map(c => c.key)
    return save()
  }

  if (command === 'draw') {
    const month = Number(args.month)
    const count = Number(args.count ?? 1)
    if (!Number.isInteger(month) || month < 1) throw new Error('--month must be 1 or more')
    if (!Number.isInteger(count) || count < 1) throw new Error('--count must be 1 or more')
    if (!log.start) console.error('No starting Threats yet: run start.\n')
    const spent = log[month] ?? []
    const hand = draw({
      stack, rooms, room: args.room, seed: args.seed, month, count,
      drawn: spent.map(entry => entry.card),
    })
    if (!hand.length) return console.log(`No cards left for ${args.room} in Month ${month}.`)
    show(hand)
    if (args.dry) return
    log[month] = [...spent, ...hand.map(c => ({ card: c.key, room: args.room, seed: args.seed }))]
    return save()
  }

  throw new Error('use: check | start --seed <seed> --players <n> | draw --seed <seed> --month <n> --room <room> [--count <n>]; also --dry')
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
