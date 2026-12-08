// node --test tools/card-effects.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOONS, THREATS } from './card-effects.mjs'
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

test('a Boon is an item with a kind, rarity, price and effect', () => {
  const kinds = ['consumable', 'equipment', 'weapon', 'loot', 'tool']
  const rarities = ['common', 'uncommon', 'rare', 'veryRare', 'legendary']
  for (const b of BOONS) {
    assert.ok(kinds.includes(b.kind) && rarities.includes(b.rarity) && b.price >= 0 && b.effect.length > 20, `#${b.n}`)
    assert.ok(['reaction', 'action', 'bonus', 'passive', 'none'].includes(b.act), `#${b.n}`)
  }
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
