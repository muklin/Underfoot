// node --test tools/money.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NAMES, underfootCurrencies } from '../foundry-module/underfoot/scripts/money.mjs'

// The rules' list as dnd5e 6 defines it.
const rules = () => ({
  pp: { label: 'Platinum', abbreviation: 'pp', conversion: 0.1, icon: 'platinum.webp' },
  gp: { label: 'Gold', abbreviation: 'gp', conversion: 1, icon: 'gold.webp' },
  ep: { label: 'Electrum', abbreviation: 'ep', conversion: 2, icon: 'electrum.webp' },
  sp: { label: 'Silver', abbreviation: 'sp', conversion: 10, icon: 'silver.webp' },
  cp: { label: 'Copper', abbreviation: 'cp', conversion: 100, icon: 'copper.webp' },
})

test('only Poppy, Cog and Shell remain, in the rules\' order', () => {
  const list = underfootCurrencies(rules())
  assert.deepEqual(Object.keys(list), ['gp', 'sp', 'cp'])
  assert.deepEqual(Object.values(list).map(c => c.label), ['Shell', 'Cog', 'Poppy'])
})

test('exchange rates and pictures are the rules\'', () => {
  const list = underfootCurrencies(rules())
  assert.deepEqual(Object.values(list).map(c => c.conversion), [1, 10, 100])
  assert.deepEqual(Object.values(list).map(c => c.icon), ['gold.webp', 'silver.webp', 'copper.webp'])
})

test('the same object is edited, and a second run changes nothing', () => {
  const list = rules()
  assert.equal(underfootCurrencies(list), list)
  const once = JSON.stringify(list)
  underfootCurrencies(list)
  assert.equal(JSON.stringify(list), once)
  assert.deepEqual(Object.keys(NAMES), ['cp', 'sp', 'gp'])
})
