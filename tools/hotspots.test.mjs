// node --test tools/hotspots.test.mjs

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FLAG, GOLD, ID, areaOf, follow, marked, share, shows, shutToPlayers, spotOf, outlineOf, shapeFrom } from '../foundry-module/underfoot/scripts/hotspot-logic.mjs'
import '../foundry-module/underfoot/scripts/hotspots.mjs'

const gm = { id: 'gm', isGM: true }
const sam = { id: 'sam', isGM: false }
const doc = (documentName, { may = true, active = false } = {}) => {
  const done = []
  return {
    documentName, active, done, id: 'page1', name: 'Thing',
    testUserPermission: () => may,
    view: async () => done.push('view'),
    execute: async scope => done.push(['execute', scope.hotspot.name]),
    sheet: { render: (...args) => done.push(['render', ...args]) },
    parent: { sheet: { render: (...args) => done.push(['parent', ...args]) } },
  }
}
const click = async (target, user, link = 'x') => {
  const warned = []
  const result = await follow({ name: 'Pond', link }, { user, resolve: async () => target, warn: text => warned.push(text) })
  return { result, warned }
}

test('marking hides the traced drawing and fills the defaults', () => {
  const change = marked({ name: ' Pond ', revealed: false })
  assert.equal(change.hidden, true)
  assert.deepEqual(change[`flags.${ID}.${FLAG}`], {
    name: 'Pond', link: '', colour: GOLD, picture: '', sound: '', revealed: false,
  })
})

test('a Player gets a hotspot only once revealed; the DM always', () => {
  assert.equal(spotOf({ flags: {} }), null)
  assert.equal(shows(null, gm), false)
  assert.equal(shows({ revealed: false }, gm), true)
  assert.equal(shows({ revealed: false }, sam), false)
  assert.equal(shows({ revealed: true }, sam), true)
})

test('the area follows the traced shape', () => {
  const polygon = areaOf({ shape: { type: 'p', points: [0, 10, 40, 0, 30, 50] } })
  assert.deepEqual([polygon.kind, polygon.left, polygon.top, polygon.width, polygon.height], ['polygon', 0, 0, 40, 50])
  assert.equal(areaOf({ shape: { type: 'r', width: 5, height: 6 } }).kind, 'rectangle')
  assert.equal(areaOf({ shape: { type: 'e', width: 5, height: 6 } }).kind, 'ellipse')
  assert.deepEqual(areaOf({ shape: { type: 'c', radius: 4 } }).width, 8)
})

test('a click opens the linked journal, page, scene or macro', async () => {
  const journal = doc('JournalEntry'), page = doc('JournalEntryPage'), scene = doc('Scene'), macro = doc('Macro')
  for (const target of [journal, page, scene, macro]) await click(target, sam)
  assert.deepEqual(journal.done, [['render', true]])
  assert.deepEqual(page.done, [['parent', true, { pageId: 'page1' }]])
  assert.deepEqual(scene.done, ['view'])
  assert.deepEqual(macro.done, [['execute', 'Pond']])
})

test('a Player without the right to a link is told nothing is there', async () => {
  const journal = doc('JournalEntry', { may: false })
  const { result, warned } = await click(journal, sam)
  assert.equal(result, null)
  assert.deepEqual(journal.done, [])
  assert.deepEqual(warned, ['Nothing to see here yet.'])
  await click(journal, gm)
  assert.equal(journal.done.length, 1)
})

test('a hotspot with no link does nothing; a lost link is named to the DM only', async () => {
  assert.deepEqual((await click(undefined, sam, '')).warned, [])
  assert.match((await click(null, gm)).warned[0], /Pond.*gone/)
  assert.deepEqual((await click(null, sam)).warned, ['Nothing to see here yet.'])
})

const book = (had, owns) => {
  const entry = { documentName: 'JournalEntry', ownership: { default: had } }
  entry.update = async change => { entry.ownership.default = change['ownership.default'] }
  const pages = owns.map((own, i) => {
    const page = { id: `p${i}`, documentName: 'JournalEntryPage', ownership: { default: own }, parent: entry }
    page.update = async change => { page.ownership.default = change['ownership.default'] }
    return page
  })
  entry.pages = { contents: pages }
  entry.updateEmbeddedDocuments = async (_name, changes) => {
    for (const change of changes) pages.find(p => p.id === change._id).ownership.default = change['ownership.default']
  }
  return { entry, pages }
}

test('sharing a journal opens it to Players, once', async () => {
  const { entry } = book(0, [-1])
  assert.equal(await share(entry), true)
  assert.equal(entry.ownership.default, 2)
  assert.equal(await share(entry), false)
  assert.equal(await share(doc('Scene')), false)
})

test('sharing a page leaves the other pages as they were', async () => {
  const { entry, pages } = book(0, [-1, -1, 3])
  assert.equal(await share(pages[0]), true)
  assert.equal(entry.ownership.default, 2)
  assert.deepEqual(pages.map(p => p.ownership.default), [2, 0, 3])
  assert.equal(await share(pages[0]), false)
  const open = book(2, [0, -1])
  assert.equal(await share(open.pages[0]), true)
  assert.deepEqual(open.pages.map(p => p.ownership.default), [2, -1])
})

test('the DM is told when Players cannot open a link', () => {
  assert.equal(shutToPlayers(doc('JournalEntry', { may: false }), [gm, sam]), true)
  assert.equal(shutToPlayers(doc('JournalEntry'), [gm, sam]), false)
  assert.equal(shutToPlayers(doc('JournalEntry', { may: false }), [gm]), false)
  assert.equal(shutToPlayers(doc('Scene', { may: false, active: true }), [sam]), false)
})

test('corners come off a drawing and go back where they were', () => {
  const drawing = { x: 100, y: 50, rotation: 0, shape: { type: 'p', width: 40, height: 20, points: [0, 0, 40, 0, 40, 20, 0, 0] } }
  assert.deepEqual(outlineOf(drawing), [[100, 50], [140, 50], [140, 70]])
  assert.deepEqual(shapeFrom(outlineOf(drawing)), { x: 100, y: 50, rotation: 0, shape: drawing.shape })
  // A turned drawing keeps its outline on the scene.
  const turned = outlineOf({ ...drawing, rotation: 180 })
  assert.deepEqual(turned.map(c => c.map(Math.round)), [[140, 70], [100, 70], [100, 50]])
  assert.deepEqual(outlineOf(shapeFrom(turned)).map(c => c.map(Math.round)), turned.map(c => c.map(Math.round)))
})
