import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { creatures } from './creature-data.mjs'
import { flora } from './flora-data.mjs'
import { tokenMacro } from './foundry-creatures.mjs'
import { magic } from './magic-data.mjs'
import { KINDS, PAGE, experience, page, squares } from './magic.mjs'

test('each magical creature has its own name, a reason and Rooms', () => {
  const names = [...creatures, ...magic].map(c => c.name)
  assert.equal(new Set(names).size, names.length)
  for (const c of magic) assert.ok(c.why && c.rooms, c.name)
})

test('each has what Encounter building needs', () => {
  const kinds = KINDS.map(([kind]) => kind)
  for (const c of magic) {
    assert.ok(kinds.includes(c.kind), c.name)
    assert.ok(squares(c) && experience(c), c.name)
    assert.ok(c.ac > 0 && c.hp > 0 && c.abil.length === 6 && c.features.length, c.name)
  }
})

test('the macro carries pictures and no reasons', () => {
  const macro = tokenMacro()
  for (const c of magic) {
    assert.ok(macro.includes(JSON.stringify(c.name)), c.name)
    assert.ok(!macro.includes(c.why), c.name)
  }
})

test('the macro files every creature by side and rating, and can run again', async () => {
  const folders = []
  const make = (name, parent) => {
    const folder = {
      id: `f${folders.length}-${name}`, name, type: 'Actor', folder: parent ?? null,
      get contents() { return actors.filter(a => a.folder === folder) },
      delete: async () => folders.splice(folders.indexOf(folder), 1),
    }
    folders.push(folder)
    return folder
  }
  const actors = [...creatures, ...magic, ...flora].map(c => ({
    name: c.name, type: 'npc', folder: null, system: { details: { cr: c.cr } },
    async update(change) { this.folder = folders.find(f => f.id === change.folder) },
  }))
  actors[0].folder = make('Foundry MCP Creatures')
  const game = { actors, folders }
  const Folder = { create: async data => make(data.name, folders.find(f => f.id === data.folder)) }
  const Macro = Object.getPrototypeOf(async () => {}).constructor
  const run = () => new Macro('game', 'ui', 'Folder', tokenMacro())(game, { notifications: { info() {} } }, Folder)

  await run()
  const made = folders.length
  await run()
  assert.equal(folders.length, made)
  assert.ok(!folders.some(f => f.name === 'Foundry MCP Creatures'))
  for (const [list, side] of [[creatures, 'Natural'], [magic, 'Unnatural']]) {
    for (const c of list) {
      const home = actors.find(a => a.name === c.name).folder
      assert.equal(`${home.folder.folder.name}/${home.folder.name}`, `Underfoot Creatures/${side}`, c.name)
      assert.match(home.name, /^CR (1\/[248]|[0-9])$/, c.name)
    }
  }
  for (const c of flora) {
    const home = actors.find(a => a.name === c.name).folder
    assert.equal(home.folder.name, 'Unnatural', c.name)
    assert.equal(home.name === 'Hazards', Boolean(c.hazard), c.name)
  }
})

test('magical creature page is current', () => {
  assert.equal(readFileSync(PAGE, 'utf8').replace(/\r\n/g, '\n'), page())
})
