// Keeps the table in Foundry's own card stacks, so Foundry's card windows stay true.
// A card in the reserve has no Foundry card.

import { newState } from './table.mjs'

export const ID = 'underfoot-cards'
const BACK = `modules/${ID}/cards/back.svg`
const STACKS = {
  deck: { name: 'Underfoot Deck', type: 'deck' },
  stack: { name: 'Encounter stack', type: 'pile' },
  discard: { name: 'Discard', type: 'pile' },
}

export async function loadData() {
  const response = await fetch(`modules/${ID}/data/cards.json`, { cache: 'no-store' })
  if (!response.ok) throw new Error('card data is missing: run tools/build-module.mjs')
  return response.json()
}

const flag = (document, name) => document.getFlag(ID, name)

// The place a Foundry card stack stands for.
const placeFor = stack => {
  const role = flag(stack, 'role')
  return role === 'hand' ? `hand:${flag(stack, 'userId')}` : role
}

const stackFor = place => game.cards.find(s => flag(s, 'role') && placeFor(s) === place)

async function ensureStack(place) {
  const found = stackFor(place)
  if (found) return found
  const userId = place.startsWith('hand:') ? place.slice(5) : null
  const kind = userId
    ? { name: `Hand: ${game.users.get(userId)?.name ?? userId}`, type: 'hand' }
    : STACKS[place]
  // Hidden from Players' screens, except a Player's own hand.
  return Cards.implementation.create({
    ...kind,
    img: BACK,
    ownership: userId ? { default: 0, [userId]: 3 } : { default: 0 },
    flags: { [ID]: userId ? { role: 'hand', userId } : { role: place } },
  })
}

// A drawn card still sits in its deck, marked as drawn.
const holds = (stack, card) => flag(card, 'key') && !(stack.type === 'deck' && card.drawn)

export function readTable(data) {
  const cards = new Map(data.cards.map(c => [c.key, c]))
  const where = {}
  for (const stack of game.cards) {
    if (!flag(stack, 'role')) continue
    for (const card of stack.cards) {
      const key = flag(card, 'key')
      if (!key) continue
      // A card gone from the card tables stays playable.
      if (!cards.has(key)) {
        cards.set(key, {
          key, side: flag(card, 'side'), rooms: flag(card, 'rooms'), name: flag(card, 'name'), text: card.description,
          number: flag(card, 'number'), twin: flag(card, 'twin'), twinName: flag(card, 'twinName'),
        })
      }
      if (holds(stack, card)) where[key] = placeFor(stack)
    }
  }
  return {
    cards,
    rooms: new Map(Object.entries(data.rooms)),
    where,
    state: { ...newState(), ...game.settings.get(ID, 'state') },
  }
}

function cardData(card) {
  return {
    name: card.name,
    type: 'base',
    face: 0,
    description: card.text,
    faces: [{ name: card.name, img: card.img, text: card.text }],
    back: { name: 'Underfoot', img: BACK },
    flags: {
      [ID]: {
        key: card.key, side: card.side, rooms: card.rooms, name: card.name,
        number: card.number ?? null, twin: card.twin ?? null, twinName: card.twinName ?? null,
      },
    },
  }
}

const idsIn = (stack, keys) => keys.map(key => {
  const card = stack.cards.find(c => flag(c, 'key') === key && holds(stack, c))
  if (!card) throw new Error(`card "${key}" is not in ${stack.name}`)
  return card.id
})

const pass = (from, to, keys) => from.pass(to, idsIn(from, keys), { chatNotification: false })

export async function applyMoves(table, moves) {
  const groups = new Map()
  for (const move of moves) {
    const route = `${move.from}>${move.to}`
    if (!groups.has(route)) groups.set(route, { ...move, keys: [] })
    groups.get(route).keys.push(move.key)
  }
  const gone = moves.find(m => m.from === 'reserve' && !table.cards.has(m.key))
  if (gone) throw new Error(`card "${gone.key}" is gone from the card tables`)
  const deck = await ensureStack('deck')
  for (const { from, to, keys } of groups.values()) {
    if (from === 'reserve') {
      await deck.createEmbeddedDocuments('Card', keys.map(key => cardData(table.cards.get(key))))
      if (to !== 'deck') await pass(deck, await ensureStack(to), keys)
    } else if (to === 'reserve') {
      if (from !== 'deck') await pass(await ensureStack(from), deck, keys)
      await deck.deleteEmbeddedDocuments('Card', idsIn(deck, keys))
    } else {
      await pass(await ensureStack(from), await ensureStack(to), keys)
    }
  }
}

// Every Player has a hand, empty to start.
export async function ensureHands() {
  for (const user of game.users.filter(u => !u.isGM)) await ensureStack(`hand:${user.id}`)
}

// Creates the stacks and the hands, and brings card text up to date, wherever each card is.
export async function refreshCards(table) {
  for (const place of Object.keys(STACKS)) await ensureStack(place)
  await ensureHands()
  for (const stack of game.cards) {
    if (!flag(stack, 'role')) continue
    const updates = []
    for (const card of stack.cards) {
      const fresh = table.cards.get(flag(card, 'key'))
      if (!fresh?.img) continue
      const { name, description, faces, flags } = cardData(fresh)
      updates.push({ _id: card.id, name, description, faces, flags })
    }
    if (updates.length) await stack.updateEmbeddedDocuments('Card', updates)
  }
}

export const saveState = state => game.settings.set(ID, 'state', state)
