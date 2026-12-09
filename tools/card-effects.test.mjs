// node --test tools/card-effects.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOONS, THREATS } from './card-effects.mjs'
import { itemData, roundOf, sources } from '../foundry-module/underfoot-cards/scripts/boons.mjs'
import { unlocked } from '../foundry-module/underfoot-cards/scripts/table.mjs'
import { effectsDoc } from './card-effects-doc.mjs'
import { creatures } from './creatures.mjs'
import { flora } from './flora-data.mjs'
import { load } from './deck.mjs'
import { magic } from './magic-data.mjs'

const { cards } = load()
const names = list => Object.values(list).flatMap(v => (Array.isArray(v) ? v : [v])).map(c => c?.name).filter(Boolean)
const published = ['Bandit', 'Bandit Captain', 'Scout', 'Spy', 'Guard', 'Noble', 'Veteran', 'Acolyte', 'Cult Fanatic',
  'Druid', 'Doppelganger', 'Animated Armor', 'Specter', 'Thug', 'Priest', 'Peg Doll']
const known = new Set([...creatures.map(c => c.name), ...names(magic), ...names(flora), ...published])

test('every card has one effect, and the side matches', () => {
  const side = new Map(cards.map(c => [c.number, c.side]))
  assert.deepEqual([...BOONS, ...THREATS].map(e => e.n).sort((a, b) => a - b), [...side.keys()].sort((a, b) => a - b))
  for (const boon of BOONS) assert.equal(side.get(boon.n), 'boon', `#${boon.n}`)
  for (const threat of THREATS) assert.equal(side.get(threat.n), 'threat', `#${threat.n}`)
})

const byNumber = new Map(cards.map(c => [c.number, c]))
let ids = 0
const build = boon => itemData({ ...byNumber.get(boon.n), boon }, {
  found: sources(boon).map(() => ({ _id: 'x', type: 'weapon', img: 'i', system: { properties: ['fin'], description: { value: '<p>book</p>' } } })),
  creature: { name: boon.base, img: 'c', uuid: 'Actor.x' },
  id: () => `id${++ids}`,
})

test('every Boon but an event makes an item named for its card', () => {
  const types = ['item', 'magic', 'spell', 'summon', 'trinket', 'loot', 'event']
  for (const b of BOONS) {
    assert.ok(types.includes(b.type) && b.price >= 0 && ['common', 'uncommon', 'rare', 'veryRare'].includes(b.rarity), `#${b.n}`)
    const item = build(b)
    if (b.type === 'event') assert.equal(item, null)
    else assert.equal(item.name, byNumber.get(b.n).name, `#${b.n}`)
  }
})

test('mechanics come from the library: magic is flagged, a spell is cast once', () => {
  const get = n => build(BOONS.find(b => b.n === n))
  const blade = get(36)
  assert.deepEqual([blade.system.magicalBonus, blade.system.properties, blade.system.rarities], [1, ['fin', 'mgc'], ['uncommon']])
  assert.match(blade.system.description.value, /Works as Rapier \+1.*book/)
  const bless = get(39)
  const [cast] = Object.values(bless.system.activities)
  assert.deepEqual([cast.type, cast.spell.uuid, bless.system.uses.autoDestroy], ['cast', 'Compendium.dnd5e.spells24.Item.phbsplBless00000', true])
  assert.equal(Object.values(get(21).system.activities)[0].type, 'summon')
})

test('a rare Boon waits for the party level', () => {
  const card = n => ({ boon: BOONS.find(b => b.n === n) })
  assert.ok(unlocked(card(37), 1))
  assert.ok(!unlocked(card(14), 4) && unlocked(card(14), 5))
  assert.ok(!unlocked(card(53), 10) && unlocked(card(53), 11))
  assert.ok(unlocked(card(68), 1), 'loot is money')
})

test('a Threat names creatures that exist, or marks them as still to write', () => {
  for (const t of THREATS) {
    for (const who of t.who) assert.ok(who.endsWith('*') || known.has(who), `#${t.n} names ${who}`)
  }
})

test('the effects file lists every card', () => {
  const doc = effectsDoc(cards)
  for (const card of cards) assert.ok(doc.includes(`| ${card.name} |`), card.name)
})

test('a spell Boon takes the uses set for it, free action and once a round', () => {
  const made = n => build(BOONS.find(b => b.n === n))
  const activity = data => Object.values(data.system.activities)[0]
  assert.deepEqual([1, 9, 18, 20].map(n => made(n).system.uses.max), ['6', '3', '3', '3'])
  assert.equal(activity(made(1)).activation.type, 'special')
  assert.equal(activity(made(9)).activation, undefined)
  assert.equal(made(20).flags['underfoot-cards'].oncePerRound, true)
  assert.equal(made(18).flags, undefined)
  assert.equal(roundOf({ started: true, id: 'c', round: 2 }), 'c:2')
  assert.equal(roundOf({ started: false, id: 'c', round: 0 }), null)
})

