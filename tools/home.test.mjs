// node --test tools/home.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ID, PICTURE, ensureHome, homeJournal, homeScene } from '../foundry-module/underfoot/scripts/home.mjs'

const scene = flags => ({ getFlag: (scope, name) => flags?.[scope]?.[name] })
const maker = () => {
  const made = { journals: [], scenes: [] }
  return {
    made,
    createJournal: async data => { made.journals.push(data); return { id: `j${made.journals.length}` } },
    createScene: async data => { made.scenes.push(data); return data },
  }
}

test('the Home scene and its two journals are made when none is marked', async () => {
  const { made, createJournal, createScene } = maker()
  await ensureHome({ scenes: { find: () => undefined }, createJournal, createScene })
  assert.deepEqual(made.journals.map(j => j.name), ['Home: Status', 'Home: Missions'])
  assert.equal(made.scenes.length, 1)
  const [home] = made.scenes
  assert.equal(home.name, 'Home')
  assert.equal(home.flags[ID].home, true)
  assert.deepEqual(home.notes.map(n => n.entryId), ['j1', 'j2'])
})

test('the journals are hidden from Players until the DM reveals them', () => {
  const journal = homeJournal({ name: 'Status', text: '<p>x</p>' })
  assert.deepEqual(journal.ownership, { default: 0 })
  assert.equal(journal.pages[0].type, 'text')
})

test('a scene already marked as Home means nothing is made', async () => {
  const { made, createJournal, createScene } = maker()
  const level = { background: { src: 'mine.jpg' }, update: async () => assert.fail('kept') }
  const marked = { ...scene({ [ID]: { home: true } }), levels: { contents: [level] }, update: async () => assert.fail('kept') }
  const result = await ensureHome({ scenes: { find: test => [scene(), marked].find(test) }, createJournal, createScene })
  assert.equal(result, null)
  assert.deepEqual(made, { journals: [], scenes: [] })
  assert.equal(homeScene([{ id: 'a' }, { id: 'b' }]).navigation, true)
})

test('the Home scene uses the house picture, and an existing Home scene without one is given it', async () => {
  const [home] = [homeScene([{ id: 'a' }, { id: 'b' }])]
  assert.equal(home.levels[0].background.src, PICTURE.src)
  assert.deepEqual([home.width, home.height], [PICTURE.width, PICTURE.height])
  assert.ok(home.notes.every(n => n.x < PICTURE.width && n.y < PICTURE.height))
  // The picture goes on the Level; the size is set only when it differs.
  const changes = []
  const level = { background: { src: '' }, update: async change => changes.push(['level', change]) }
  const bare = {
    ...scene({ [ID]: { home: true } }), levels: { contents: [level] }, width: 5760, height: 3240,
    update: async change => changes.push(['scene', change]),
  }
  await ensureHome({ scenes: { find: test => [bare].find(test) } })
  assert.deepEqual(changes, [
    ['level', { background: { src: PICTURE.src } }],
    ['scene', { width: PICTURE.width, height: PICTURE.height }],
  ])
})
