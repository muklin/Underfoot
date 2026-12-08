// node --test tools/deck.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildDeck, buildStack, draw, eligible, load, parseCard, parseTables, startingThreats } from './deck.mjs'

const rooms = new Map([['living-room', ['warm', 'food']], ['basement', ['wet', 'dark']]])
const cell = (name, where) => `**${name}**<br>${where ? `<sub>${where}</sub><br>` : ''}[Keep] Text.`
const row = id => ({ id, boon: cell(`Boon ${id}`), threat: cell(`Threat ${id}`) })
const library = ['a', 'b', 'c', 'd', 'e', 'f'].map(row)
const { cards } = buildDeck({ rooms, library })
const pick = (boon, threat, extra = {}) => ({
  player: 'Sam', level: 'yes', boon: `Boon ${boon}`, threat: `Threat ${threat}`, ...extra,
})
const keys = list => list.map(c => c.key)
const stacked = (picks, start) => buildStack({ cards, picks, start })
const here = { rooms, room: 'living-room', seed: 's', month: 1 }
const all = (stack, extra = {}) => draw({ stack, ...here, count: 999, ...extra })

test('tables are read by header, and a stray pipe is flagged', () => {
  const rows = parseTables('| id | boon |\n|---|---|\n| x | one |\n| y | two | extra |\n')
  assert.deepEqual(rows[0], { id: 'x', boon: 'one' })
  assert.equal(rows[1]._bad, true)
})

test('a card cell gives name, Rooms and text', () => {
  assert.deepEqual(parseCard('**Thimble Helm**<br><sub>Living Room, high</sub><br>[Keep] A helm.'), {
    name: 'Thimble Helm', rooms: ['living-room', 'high'], text: '[Keep] A helm.',
  })
  assert.deepEqual(parseCard(cell('x')).rooms, ['any'])
})

test('the repo Deck and picks are sound', () => {
  const real = load()
  assert.deepEqual(real.errors, [])
  assert.deepEqual(buildStack(real).errors, [])
  assert.equal(real.rooms.size, 14)
  for (const room of real.rooms.keys()) {
    const fits = eligible(real.cards, real.rooms, room)
    for (const side of ['boon', 'threat']) {
      assert.ok(fits.some(c => c.side === side), `${room} has no ${side} card`)
    }
  }
})

test('a row gives the cards its columns hold', () => {
  const built = buildDeck({ rooms, library: [row('p'), { id: 'q', threat: cell('Solo') }] })
  assert.deepEqual(built.errors, [])
  assert.deepEqual(keys(built.cards), ['p:boon', 'p:threat', 'q:threat'])
})

test('bad cards are reported', () => {
  const { errors } = buildDeck({
    rooms,
    library: [
      { id: 'p', boon: 'no name' }, { id: 'q', threat: cell('x', 'moon') },
      { id: 'r', threat: '**Empty**' }, { id: 's', boon: cell('x') }, { id: 's', boon: cell('y') },
    ],
  })
  assert.equal(errors.length, 5)
})

test('a Player picks any Boon and any Threat', () => {
  const { stack, errors } = stacked([pick('a', 'f')])
  assert.deepEqual(errors, [])
  assert.deepEqual(keys(stack), ['a:boon', 'f:threat'])
  assert.ok(stack.every(c => !('player' in c)))
})

test('a picked name is matched loosely', () => {
  const { errors, stack } = stacked([pick('a', 'b', { boon: '**boon  A**' })])
  assert.deepEqual(errors, [])
  assert.equal(stack.length, 2)
})

test('a picked name needs no accents', () => {
  const built = buildDeck({ rooms, library: [{ id: 'w', boon: cell('Wētā Charm') }, row('t')] }).cards
  const { errors } = buildStack({ cards: built, picks: [pick('x', 't', { boon: 'weta charm' })] })
  assert.deepEqual(errors, [])
})

test('only Deck cards can be picked, one of each side', () => {
  const { stack, errors } = stacked([
    pick('a', 'b', { boon: 'Homemade' }),
    pick('a', 'b', { threat: 'Boon c' }),
    pick('a', 'b', { player: '' }),
  ])
  assert.equal(errors.length, 3)
  assert.equal(stack.length, 0)
})

test('a Pair not marked level stays out; a blank row is ignored', () => {
  const { stack, waiting, errors } = stacked([
    pick('a', 'b', { level: '' }), { player: '', level: '', boon: '', threat: '' },
  ])
  assert.deepEqual(errors, [])
  assert.equal(stack.length, 0)
  assert.equal(waiting.length, 1)
})

test('a card already in the stack cannot be picked', () => {
  assert.equal(stacked([pick('a', 'b'), pick('a', 'c')]).errors.length, 1)
  assert.equal(stacked([pick('a', 'b')], ['b:threat']).errors.length, 1)
})

test('starting Threats join the stack and can be drawn', () => {
  const { stack, errors } = stacked([pick('a', 'b')], ['c:threat', 'd:threat'])
  assert.deepEqual(errors, [])
  assert.deepEqual(keys(all(stack)).sort(), ['a:boon', 'b:threat', 'c:threat', 'd:threat'])
  assert.equal(stacked([], ['gone:threat']).errors.length, 1)
})

test('one starting Threat per Player, from Threat cards not yet in the stack', () => {
  const { stack } = stacked([pick('a', 'b')])
  for (const players of [4, 5]) {
    const start = startingThreats({ cards, stack, seed: 's', players })
    assert.equal(new Set(keys(start)).size, players)
    assert.ok(start.every(c => c.side === 'threat' && !stack.includes(c)))
  }
})

test('the starting draw is random by seed and needs a seed and Players', () => {
  const draws = [1, 2, 3, 4, 5, 6].map(n =>
    keys(startingThreats({ cards, seed: `s${n}`, players: 4 })).join())
  assert.ok(new Set(draws).size > 1)
  assert.throws(() => startingThreats({ cards, seed: '', players: 4 }))
  assert.throws(() => startingThreats({ cards, seed: 's', players: NaN }))
  assert.throws(() => startingThreats({ cards, seed: 's', players: 7 }))
})

test('a draw needs a seed and a Month', () => {
  assert.throws(() => all([], { seed: '' }))
  assert.throws(() => all([], { month: 0 }))
})

test('the same seed gives the same order; seed and Month change it', () => {
  assert.deepEqual(keys(all(cards)), keys(all(cards)))
  const orders = extra => new Set([1, 2, 3, 4, 5].map(n => keys(all(cards, extra(n))).join()))
  assert.ok(orders(n => ({ seed: `s${n}` })).size > 1)
  assert.ok(orders(n => ({ month: n })).size > 1)
})

test('a spent card does not come back, and the stack runs out', () => {
  const drawn = []
  for (;;) {
    const [next] = all(cards, { drawn, count: 1 })
    if (!next) break
    assert.ok(!drawn.includes(next.key))
    drawn.push(next.key)
  }
  assert.equal(drawn.length, cards.length)
})

test('a card is drawn only where it fits', () => {
  const built = buildDeck({
    rooms,
    library: [{ id: 'wet', boon: cell('w', 'wet') }, { id: 'sofa', boon: cell('s', 'Living Room') }],
  })
  assert.deepEqual(keys(all(built.cards)), ['sofa:boon'])
  assert.throws(() => all(built.cards, { room: 'moon' }))
})

test('numbers are unique, and twins point at each other', () => {
  const numbered = (no, id, side, twin = '') => ({ no, id, [side]: cell(`${side} ${id}`), twin })
  const good = buildDeck({ rooms, library: [numbered('1', 'p', 'boon', '2'), numbered('2', 'p', 'threat', '1')] })
  assert.deepEqual(good.errors, [])
  assert.deepEqual(good.cards.map(c => [c.key, c.number, c.twin]), [['p:boon', 1, 2], ['p:threat', 2, 1]])
  const { errors } = buildDeck({
    rooms,
    library: [
      numbered('1', 'a', 'boon', '2'), numbered('2', 'b', 'threat'), numbered('2', 'c', 'threat'),
      numbered('', 'd', 'boon'), numbered('3', 'e', 'boon', '9'),
    ],
  })
  assert.equal(errors.length, 4)
})

test('every repo card has its own number', () => {
  const { cards: real } = load()
  assert.ok(real.every(c => Number.isInteger(c.number)))
  assert.equal(new Set(real.map(c => c.number)).size, real.length)
})

test('a new card leaves the others in order', () => {
  const before = keys(all(cards))
  const grown = buildDeck({ rooms, library: [...library, row('new')] }).cards
  assert.deepEqual(keys(all(grown)).filter(k => !k.startsWith('new:')), before)
})
