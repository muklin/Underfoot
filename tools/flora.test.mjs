import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { RATINGS, abilities, creatures, mod, rateCreature, sizeOf } from './creatures.mjs'
import { flora } from './flora-data.mjs'
import { PAGE, page } from './flora.mjs'
import { actorData, features } from './foundry-creatures.mjs'
import { magic } from './magic-data.mjs'

const texts = c => [...(c.traits ?? []), ...(c.actions ?? [])].map(([, text]) => text)
const plants = flora.filter(c => !c.hazard)

test('names are unique, and each has a reason, Rooms and a way out', () => {
  const names = [...creatures, ...magic, ...flora].map(c => c.name)
  assert.equal(new Set(names).size, names.length)
  for (const c of flora) assert.ok(c.why && c.rooms && c.way, c.name)
})

test('each turns into a Foundry sheet', () => {
  for (const c of flora) {
    assert.equal(actorData(c).system.details.type.value, 'plant', c.name)
    assert.ok(features(c).length, c.name)
    assert.ok(sizeOf(c), c.name)
  }
})

test('plants rate exactly', () => {
  for (const c of plants) assert.equal(rateCreature(c).step, RATINGS.indexOf(c.cr), c.name)
})

test('damage averages match their dice, and attacks come from an ability', () => {
  for (const c of flora) {
    for (const text of texts(c)) {
      for (const [whole, average, count, die, sign, extra] of text.matchAll(/(\d+) \((\d+)d(\d+)(?: ([+-]) (\d+))?\)/g)) {
        const expected = Math.floor(count * (Number(die) + 1) / 2 + (sign === '-' ? -1 : 1) * Number(extra ?? 0))
        assert.equal(Number(average), expected, `${c.name}: ${whole}`)
      }
    }
  }
  for (const c of plants) {
    const legal = abilities(c).slice(0, 2).map(score => mod(score) + 2)
    const found = texts(c).flatMap(t => [...t.matchAll(/Attack Roll:\* \+(\d+)/g)].map(m => Number(m[1])))
    for (const bonus of found) assert.ok(legal.includes(bonus), c.name)
    assert.equal(c.atk, Math.max(...found), c.name)
  }
})

test('mould and plant page is current', () => {
  assert.equal(readFileSync(PAGE, 'utf8').replace(/\r\n/g, '\n'), page())
})
