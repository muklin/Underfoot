// node --test tools/players.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { characterData, ensureCharacter } from '../foundry-module/underfoot/scripts/players.mjs'

const player = (extra = {}) => ({
  id: 'sam', name: 'Sam', isGM: false, character: null, updated: [],
  async update(change) { this.updated.push(change) }, ...extra,
})
const actors = (...list) => ({ find: test => list.find(test) })
const maker = () => {
  const made = []
  return { made, create: async data => { made.push(data); return { id: `actor${made.length}`, ...data } } }
}

test('a Player with no character gets one they own, and it is set as theirs', async () => {
  const { made, create } = maker()
  const sam = player()
  const actor = await ensureCharacter(sam, { actors: actors(), create })
  assert.equal(made.length, 1)
  assert.deepEqual(made[0], characterData(sam))
  assert.equal(made[0].type, 'character')
  assert.deepEqual(made[0].ownership, { default: 0, sam: 3 })
  assert.deepEqual(sam.updated, [{ character: actor.id }])
})

test('a Player who has a character, or owns one, gets no new one', async () => {
  const { made, create } = maker()
  const has = player({ character: { id: 'mine' } })
  assert.equal((await ensureCharacter(has, { actors: actors(), create })).id, 'mine')
  const owns = player()
  const theirs = { id: 'theirs', type: 'character', ownership: { sam: 3 } }
  assert.equal(await ensureCharacter(owns, { actors: actors({ id: 'other', type: 'character', ownership: {} }, theirs), create }), theirs)
  assert.deepEqual(owns.updated, [{ character: 'theirs' }])
  assert.equal(made.length, 0)
})

test('the Gamemaster gets no character', async () => {
  const { made, create } = maker()
  assert.equal(await ensureCharacter(player({ isGM: true }), { actors: actors(), create }), null)
  assert.equal(made.length, 0)
})
