// node --test tools/loot.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FLAG, ID, dropsLoot, lootDownedTokens, markForLoot } from '../foundry-module/underfoot/scripts/loot.mjs'

const token = ({ marked = true, pile = false } = {}) => ({
  marked, pile,
  getFlag: (scope, key) => (scope === ID && key === FLAG ? marked : undefined),
})
const stand = (hp, tokens, isToken = false) => ({
  isToken, token: tokens[0], system: { attributes: { hp: { value: hp } } },
  getActiveTokens: () => tokens,
})
const itemPiles = () => {
  const turned = []
  return {
    turned,
    isValidItemPile: t => t.pile,
    turnTokensIntoItemPiles: async list => { turned.push(...list) },
  }
}

test('only a marked creature at 0 HP, not yet a pile, drops loot', () => {
  assert.equal(dropsLoot({ hp: 0, marked: true, pile: false }), true)
  assert.equal(dropsLoot({ hp: -3, marked: true, pile: false }), true)
  assert.equal(dropsLoot({ hp: 1, marked: true, pile: false }), false)
  assert.equal(dropsLoot({ hp: 0, marked: false, pile: false }), false)
  assert.equal(dropsLoot({ hp: 0, marked: true, pile: true }), false)
})

test('a downed marked token becomes a pile; others are left', async () => {
  const mine = token(), other = token({ marked: false }), done = token({ pile: true })
  const api = itemPiles()
  const turned = await lootDownedTokens(stand(0, [mine, other, done]), { api })
  assert.deepEqual(turned, [mine])
  assert.deepEqual(api.turned, [mine])
})

test('a wounded creature, or no Item Piles, changes nothing', async () => {
  const api = itemPiles()
  assert.deepEqual(await lootDownedTokens(stand(4, [token()]), { api }), [])
  assert.deepEqual(api.turned, [])
  assert.deepEqual(await lootDownedTokens(stand(0, [token()]), { api: null }), [])
})

test('an unlinked token uses its own token', async () => {
  const mine = token()
  const api = itemPiles()
  assert.deepEqual(await lootDownedTokens(stand(0, [mine], true), { api }), [mine])
})

test('marking and unmarking set and clear the flag', async () => {
  const calls = []
  const doc = { setFlag: async (...a) => calls.push(['set', ...a]), unsetFlag: async (...a) => calls.push(['unset', ...a]) }
  await markForLoot([doc, { document: doc }])
  await markForLoot(doc, false)
  assert.deepEqual(calls, [['set', ID, FLAG, true], ['set', ID, FLAG, true], ['unset', ID, FLAG]])
})
