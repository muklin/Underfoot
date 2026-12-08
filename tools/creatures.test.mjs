import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BESTIARY, GROUPS, RATINGS, abilities, bestiary, creatures, mod, rateCreature, sizeOf, squares, trueSize } from './creatures.mjs'

const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan']
const texts = c => [c.traits, c.actions, c.bonus, c.reactions].flatMap(list => (list ?? []).map(([, text]) => text))
const translated = creatures.filter(c => c.from)

test('unique names, each source translated once, every group listed', () => {
  assert.equal(new Set(creatures.map(c => c.name)).size, creatures.length)
  assert.equal(new Set(translated.map(c => c.from[0])).size, translated.length)
  for (const c of creatures) assert.ok(GROUPS.some(([group]) => group === c.group), c.name)
})

test('ratings sit in range and lean low', () => {
  for (const c of creatures) assert.ok(c.cr >= 0.125 && c.cr <= 4, c.name)
  // Only the largest pass 2.
  for (const c of creatures.filter(c => c.cr > 2)) assert.equal(sizeOf(c), 'Gargantuan', c.name)
  assert.ok(creatures.filter(c => c.cr <= 0.5).length / creatures.length >= 0.6)
})

test('size on the map follows real body length, 10 mm to a square', () => {
  assert.deepEqual([4, 8, 10, 20, 30, 70].map(trueSize), ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'])
  for (const c of creatures) {
    assert.ok(SIZES.includes(c.build), c.name)
    if (!c.swarm && sizeOf(c) === 'Gargantuan') assert.equal(squares(c), Math.round(c.mm / 10), c.name)
    else assert.ok(squares(c) <= 4, c.name)
  }
})

test('translations keep the source rating and are built no bigger', () => {
  for (const c of translated) {
    const [, size, cr] = c.from
    assert.equal(c.cr, cr, c.name)
    assert.ok(SIZES.indexOf(c.build) <= SIZES.indexOf(size), c.name)
  }
})

test('new blocks rate exactly; translated ones within one step', () => {
  const off = creatures.flatMap(c => {
    const miss = Math.abs(rateCreature(c).step - RATINGS.indexOf(c.cr))
    return miss > (c.from ? 1 : 0) ? [`${c.name}: stated ${c.cr}, checks ${rateCreature(c).cr}`] : []
  })
  assert.deepEqual(off, [])
})

test('damage averages match their dice', () => {
  for (const c of creatures) {
    for (const text of texts(c)) {
      for (const [whole, average, count, die, sign, extra] of text.matchAll(/(\d+) \((\d+)d(\d+)(?: ([+-]) (\d+))?\)/g)) {
        const expected = Math.floor(count * (Number(die) + 1) / 2 + (sign === '-' ? -1 : 1) * Number(extra ?? 0))
        assert.equal(Number(average), expected, `${c.name}: ${whole}`)
      }
    }
  }
})

test('attack bonuses come from an ability, and the best one is declared', () => {
  for (const c of creatures) {
    const legal = abilities(c).slice(0, 2).map(score => mod(score) + 2)
    const found = texts(c).flatMap(t => [...t.matchAll(/Attack Roll:\* \+(\d+)/g)].map(m => Number(m[1])))
    assert.ok(found.length, c.name)
    for (const bonus of found) assert.ok(legal.includes(bonus), `${c.name}: +${bonus}, abilities allow ${legal}`)
    assert.equal(c.atk, Math.max(...found), c.name)
  }
})

test('synergies cover about a tenth and name real creatures', () => {
  const linked = creatures.filter(c => c.synergy)
  assert.ok(linked.length >= creatures.length / 10 && linked.length <= creatures.length / 7)
  for (const c of linked) assert.ok(creatures.some(other => other.name === c.synergy[0]), c.synergy[0])
})

test('bestiary on disk is current', () => {
  assert.equal(readFileSync(BESTIARY, 'utf8').replace(/\r\n/g, '\n'), bestiary())
})
