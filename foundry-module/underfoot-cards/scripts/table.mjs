// Where cards are and how they move. Pure: no Foundry, no files.
// Places: 'reserve', 'deck', 'stack', 'discard', 'hand:<userId>'. An unlisted card is in reserve.

export const PLACE_NAMES = { reserve: 'Reserve', deck: 'Deck', stack: 'Encounter stack', discard: 'Discard' }
const HISTORY = 100

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
export const escape = text => String(text).replace(/[&<>"]/g, c => ENTITIES[c])
export const roomName = key => key.split('-')
  .map(w => w === 'and' ? w : w[0].toUpperCase() + w.slice(1)).join(' ')
// A card is shown by name, and its Twin by name. Numbers are not shown.
export const cardTitle = card => card.name
export const twinText = card => card.twinName ? `Twin: ${card.twinName}` : ''

export const newState = () => ({
  seed: '', started: false, known: [], entries: {}, top: [], pairs: {}, entered: 0, won: [], history: [],
})

export const placeOf = (table, key) => table.where[key] ?? 'reserve'

const isPlace = place => Object.hasOwn(PLACE_NAMES, place) || /^hand:.+/.test(place)

export function eligible(cards, rooms, room) {
  const tags = rooms.get(room)
  if (!tags) throw new Error(`unknown room "${room}". Rooms: ${[...rooms.keys()].join(', ')}`)
  return cards.filter(c => c.rooms.some(r => r === 'any' || r === room || tags.includes(r)))
}

// 53-bit string hash. Same text, same number, in any browser.
export function hash(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return 4294967296 * (2097151 & b) + (a >>> 0)
}

const bySalt = (cards, salt) => cards
  .map(c => [hash(salt(c)), c])
  .sort(([a, x], [b, y]) => a - b || x.key.localeCompare(y.key))
  .map(([, c]) => c)

// Lower case without accents, so "weta" finds "wētā".
export const fold = text => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const plain = name => fold(name).replace(/\*/g, '').replace(/’/g, "'").trim().replace(/\s+/g, ' ')

// A Threat modifier is a hazard or an event: a Threat card that is not an enemy for the whole Encounter.
// It may fire during an Encounter; the GM chooses whether to use it (docs/adr/0009). Creatures and NPCs are Threats.
export const isModifier = card => card.side === 'threat' && ['hazard', 'event'].includes(card.threat?.kind)

// For a random Encounter at a Room, three cards, drawn from all the cards by seed; nothing moves.
// A Threat and a Threat modifier that suit it come first. The Boon is the Twin of the Threat, else the Twin
// of the modifier, else one that suits the Room.
export function randomDraw(cards, rooms, room, seed) {
  const suited = pool => bySalt(eligible(pool, rooms, room), c => `${seed}/${c.key}`)[0]
  const threat = suited(cards.filter(c => c.side === 'threat' && !isModifier(c)))
  if (!threat) throw new Error(`no Threat card suits "${room}"`)
  const modifier = suited(cards.filter(isModifier)) ?? null
  const twinOf = card => card?.twin == null ? null : cards.find(c => c.number === card.twin && c.side === 'boon') ?? null
  const boon = twinOf(threat) ?? twinOf(modifier) ?? suited(cards.filter(c => c.side === 'boon')) ?? null
  return { threat, modifier, boon }
}

// A card by key or by name.
export function find(table, wanted) {
  const card = table.cards.get(wanted)
    ?? [...table.cards.values()].find(c => plain(c.name) === plain(wanted))
  if (!card) throw new Error(`no card called "${wanted}"`)
  return card
}

// A rare Boon waits for the party's level, as the book gives out magic (docs/adr/0007). Loot is money.
const FROM_LEVEL = { rare: 5, veryRare: 11, legendary: 17 }
export const unlocked = (card, level = 1) => card.boon?.type === 'loot' || level >= (FROM_LEVEL[card.boon?.rarity] ?? 0)

// A hand holds Boons only.
// The GM's own hand may hold anything (a Threat or modifier kept for later, docs/adr/0009); `own` says it is theirs.
export const bars = (side, place, own = false) => side === 'threat' && place.startsWith('hand:') && !own

const at = (table, place) => [...table.cards.values()].filter(c => placeOf(table, c.key) === place)

// The stack in draw order. Cards put on top come first, newest first.
// Each entry into the stack gives a card a fresh seeded place; the rest keep their order.
export function order(table, room) {
  const { seed, top, entries } = table.state
  const inStack = at(table, 'stack')
  const fits = room ? eligible(inStack, table.rooms, room) : inStack
  const onTop = top.map(key => fits.find(c => c.key === key)).filter(Boolean)
  const rest = fits.filter(c => !onTop.includes(c))
  return [...onTop, ...bySalt(rest, c => `${seed}/${c.key}/${entries[c.key] ?? 0}`)]
}

function relocate(table, cards, to, { top = false, pick } = {}) {
  const { state } = table
  const keys = cards.map(c => c.key)
  const moves = keys.map(key => ({ key, from: placeOf(table, key), to }))
  const entries = { ...state.entries }
  if (to === 'stack') for (const key of keys) entries[key] = (entries[key] ?? 0) + 1
  const rest = state.top.filter(key => !keys.includes(key))
  const before = { seed: state.seed, started: state.started, top: state.top, entries: state.entries, won: state.won ?? [] }
  return {
    moves,
    state: {
      ...state,
      entries,
      top: to === 'stack' && top ? [...keys, ...rest] : rest,
      history: [...state.history, { moves, before, pick }].slice(-HISTORY),
    },
  }
}

const operations = {
  move(table, { keys, to, top }, userId, isGM) {
    if (!isPlace(to)) throw new Error(`no place called "${to}"`)
    if (!keys?.length) throw new Error('choose a card')
    const cards = [...new Set(keys.map(k => find(table, k)))]
    for (const card of cards) {
      if (bars(card.side, to, isGM && to === `hand:${userId}`)) throw new Error(`${card.name} is a Threat: only a Boon can go into a Player's hand`)
      if (placeOf(table, card.key) === to) {
        throw new Error(`${card.name} is already there: ${PLACE_NAMES[to] ?? 'that hand'}`)
      }
    }
    return relocate(table, cards, to, { top })
  },

  draw(table, { room }) {
    if (!table.state.seed) throw new Error('draw the starting Threats first: they set the seed')
    const [card] = order(table, room)
    if (!card) throw new Error('no card in the Encounter stack fits')
    return { ...relocate(table, [card], 'discard'), card }
  },

  // One random Threat per Player, from the Deck, once.
  start(table, { seed, players }) {
    if (table.state.started) throw new Error('the starting Threats are already drawn')
    if (!seed) throw new Error('the starting draw needs a seed')
    if (!Number.isInteger(players) || players < 1) throw new Error('Players must be 1 or more')
    const free = at(table, 'deck').filter(c => c.side === 'threat')
    if (free.length < players) throw new Error('not enough Threat cards in the Deck')
    const cards = bySalt(free, c => `${seed}/start/${c.key}`).slice(0, players)
    const result = relocate(table, cards, 'stack')
    return { ...result, state: { ...result.state, seed, started: true } }
  },

  // The Encounter draw (docs/deck/rules.md). Two cards: the next from the stack, then its Twin from the Deck
  // or, with no Twin there, the next from the stack. A card that names the Room is in; a Threat with a Boon
  // are both in; two of a side are out. Every card drawn ends in the Discard. Nothing in: free passage.
  encounter(table, { room }) {
    if (!table.state.seed) throw new Error('draw the starting Threats first: they set the seed')
    if (!room) throw new Error('choose a Room')
    const tags = table.rooms.get(room)
    if (!tags) throw new Error(`unknown room "${room}"`)
    const [first, next] = order(table)
    if (!first) throw new Error('the Encounter stack is empty')
    const twin = first.twin == null ? null
      : [...table.cards.values()].find(c => c.number === first.twin && placeOf(table, c.key) === 'deck')
    const second = twin ?? next
    if (!second) throw new Error('the Encounter stack has only one card')
    const drawn = [first, second]
    // A card for anywhere does not name the Room.
    const names = card => card.rooms.some(r => r !== 'any' && (r === room || tags.includes(r)))
    const kept = first.side !== second.side ? drawn : drawn.filter(names)
    const result = relocate(table, drawn, 'discard')
    // The Boons present, waiting for the Encounter to be defeated.
    const won = kept.filter(card => card.side === 'boon').map(card => card.key)
    return { ...result, state: { ...result.state, won }, drawn, kept }
  },

  // The party enters a Room: one Threat that names it comes from the reserve into the Deck, by seed.
  // A card for anywhere is not "of that Room". With none left, nothing is added.
  enter(table, { room }) {
    const { state } = table
    if (!state.seed) throw new Error('draw the starting Threats first: they set the seed')
    if (!room) throw new Error('choose a Room')
    const fits = eligible(at(table, 'reserve').filter(c => c.side === 'threat' && c.rooms.some(r => r !== 'any')), table.rooms, room)
    const [card] = bySalt(fits, c => `${state.seed}/enter/${state.entered}/${c.key}`)
    if (!card) return { moves: [], state, card: null }
    const result = relocate(table, [card], 'deck')
    return { ...result, state: { ...result.state, entered: state.entered + 1 }, card }
  },

  // The Encounter is defeated: a Boon that was present goes into a Player's hand. With several
  // Players in it, who gets the Boon is open; the Gamemaster chooses.
  award(table, { key, userId }) {
    if (!userId) throw new Error('choose a Player')
    const card = find(table, key)
    const won = table.state.won ?? []
    if (!won.includes(card.key)) throw new Error(`${card.name} was not in the last Encounter`)
    if (placeOf(table, card.key) !== 'discard') throw new Error(`${card.name} has moved since`)
    const result = relocate(table, [card], `hand:${userId}`)
    return { ...result, state: { ...result.state, won: won.filter(k => k !== card.key) }, card }
  },

  // A Player plays a Boon out of their hand into the Discard. The item is made on the Gamemaster's screen.
  play(table, { key }, userId) {
    const card = find(table, key)
    if (card.side !== 'boon') throw new Error('only a Boon can be played')
    if (placeOf(table, card.key) !== `hand:${userId}`) throw new Error(`${card.name} is not in your hand`)
    return { ...relocate(table, [card], 'discard'), card }
  },

  // A Pair goes straight into the stack. A Player has one Pair in play until the Gamemaster resets it.
  pick(table, { boon, threat, level }, userId, isGM) {
    const [b, t] = [find(table, boon), find(table, threat)]
    if (b.side !== 'boon' || t.side !== 'threat') throw new Error('a Pair is one Boon card and one Threat card')
    for (const card of [b, t]) {
      if (placeOf(table, card.key) !== 'deck') throw new Error(`${card.name} is not in the Deck`)
    }
    if (!isGM && !unlocked(b, level)) throw new Error(`${b.name} is too powerful for the party yet`)
    const { pairs } = table.state
    if (!isGM && pairs[userId]) throw new Error('You have already picked your pair. The GM must offer you to pick again first.')
    const result = relocate(table, [b, t], 'stack', { pick: { userId } })
    const mine = isGM ? pairs : { ...pairs, [userId]: { boon: b.key, threat: t.key } }
    return { ...result, state: { ...result.state, pairs: mine }, pair: { boon: b, threat: t } }
  },

  // The Gamemaster lets one Player, or everyone, add another Pair.
  reset(table, { userId, all }) {
    const { pairs } = table.state
    if (all) return { moves: [], state: { ...table.state, pairs: {} } }
    if (!pairs[userId]) throw new Error('that Player has no Pair in play')
    const { [userId]: _, ...rest } = pairs
    return { moves: [], state: { ...table.state, pairs: rest } }
  },

  undo(table) {
    const { state } = table
    const last = state.history.at(-1)
    if (!last) throw new Error('nothing to undo')
    for (const { key, to } of last.moves) {
      if (placeOf(table, key) !== to) throw new Error('those cards have moved since')
    }
    // Undoing a Pair gives that Player the right to add one again.
    const pairs = { ...state.pairs }
    if (last.pick) delete pairs[last.pick.userId]
    return {
      // A Threat taken out of a hand stays out.
      moves: last.moves.map(({ key, from, to }) => ({ key, from: to, to: from }))
        .filter(({ key, to }) => !bars(find(table, key).side, to)),
      state: { ...state, ...last.before, pairs, history: state.history.slice(0, -1) },
    }
  },
}

// Anyone picks and plays their own Boons. The Gamemaster runs the rest; the `who` setting can let any Player draw and move.
export function can(action, { isGM, who }) {
  if (isGM || action === 'pick' || action === 'play') return true
  return (action === 'draw' || action === 'move') && who === 'all'
}

export function apply(table, action, args = {}, userId, isGM = false) {
  if (!Object.hasOwn(operations, action)) throw new Error(`unknown action "${action}"`)
  return operations[action](table, args, userId, isGM)
}

// Cards seen for the first time go where the Gamemaster says: the Deck or the reserve.
export function arrivals(table, newPlace) {
  const fresh = [...table.cards.keys()].filter(key => !table.state.known.includes(key))
  return {
    moves: newPlace === 'deck'
      ? fresh.filter(key => placeOf(table, key) === 'reserve').map(key => ({ key, from: 'reserve', to: 'deck' }))
      : [],
    state: { ...table.state, known: [...table.state.known, ...fresh] },
    count: fresh.length,
  }
}
