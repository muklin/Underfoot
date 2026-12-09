// node --test tools/journal.test.mjs

import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { entryFor, hotspotsPage, pathFor, plan, titleOf, wanted } from '../foundry-module/underfoot/scripts/journal-logic.mjs'
import { sync } from '../foundry-module/underfoot/scripts/journal.mjs'

test('templates and pictures stay out; files group into journals', () => {
  assert.ok(wanted('people/old-bodkin.md'))
  for (const path of ['people/_template.md', 'scenes/_template/scene.md', 'scenes/deck/deck.webp']) assert.ok(!wanted(path))
  assert.deepEqual(entryFor('party.md'), { dir: '', name: 'Party and index' })
  assert.deepEqual(entryFor('people/a.md'), { dir: 'people', name: 'People' })
  assert.deepEqual(entryFor('scenes/old-deck/encounters/a.md'), { dir: 'scenes/old-deck', name: 'Scene: Old Deck' })
  assert.equal(pathFor('scenes/deck', 'Wētā at Night!', new Set()), 'scenes/deck/encounters/weta-at-night.md')
  assert.equal(pathFor('people', 'Ann', new Set(['people/ann.md'])), 'people/ann-2.md')
  assert.equal(titleOf('people/x.md', '# Old Bodkin *(proposed)*\n\ntext'), 'Old Bodkin (proposed)')
})

test('only the side that changed is copied across; both changed is a conflict', () => {
  const page = (path, text, base) => ({ id: path, path, text, base, dir: 'people', name: 'x' })
  const types = (file, mine, base) => plan({ 'a.md': file }, [page('a.md', mine, base)]).map(a => a.type)
  assert.deepEqual(types('new\r\n', 'old', 'old'), ['toPage'])
  assert.deepEqual(types('old\n', 'new', 'old'), ['toFile'])
  assert.deepEqual(types('same\n', 'same', 'same'), [])
  assert.deepEqual(types('same', 'same', 'old'), ['mark'])
  const [clash] = plan({ 'a.md': 'file' }, [page('a.md', 'mine', 'old')])
  assert.deepEqual([clash.type, clash.text, clash.kept, clash.copy], ['conflict', 'file', 'mine', 'a.conflict.md'])
  // A missing side is made again, never deleted; a copied page gets its own file.
  assert.deepEqual(plan({}, [page('a.md', 't', 't')]).map(a => [a.type, a.path]), [['newFile', 'a.md']])
  const twice = plan({ 'people/x.md': 't' }, [page('people/x.md', 't', 't'), page('people/x.md', 't2', 't')])
  assert.deepEqual(twice.map(a => [a.type, a.path]), [['newFile', 'people/x-2.md']])
})

// A folder in memory, shaped like the browser's folder handles.
function disk(tree) {
  return {
    kind: 'directory', tree,
    async *entries() {
      for (const [name, value] of Object.entries(tree)) {
        yield [name, typeof value === 'string' ? file(tree, name) : disk(value)]
      }
    },
    async getDirectoryHandle(name) { return disk(tree[name] ??= {}) },
    async getFileHandle(name) { tree[name] ??= ''; return file(tree, name) },
    async removeEntry(name) { delete tree[name] },
  }
}
const file = (tree, name) => ({
  kind: 'file',
  getFile: async () => ({ text: async () => tree[name] }),
  createWritable: async () => ({ write: async text => { tree[name] = text }, close: async () => {} }),
})

function foundry() {
  let ids = 0
  const doc = data => ({
    ...data, id: `d${++ids}`, uuid: `JournalEntry.d${ids}`,
    getFlag(scope, key) { return this.flags?.[scope]?.[key] },
    async update(change) { Object.assign(this, change) },
  })
  const list = () => Object.assign([], { contents: null })
  const folders = list(), journal = list()
  Object.assign(globalThis, {
    CONST: { SHOWDOWN_OPTIONS: {} },
    showdown: { Converter: class { makeHtml(t) { return `<p>${t}</p>` } makeMarkdown(h) { return h.replace(/<\/?p>/g, '') } } },
    game: { folders, journal },
    Folder: { implementation: { create: async data => { const f = doc(data); folders.push(f); return f } } },
    JournalEntry: {
      implementation: {
        create: async data => {
          const entry = doc({ ...data, folder: folders.find(f => f.id === data.folder) })
          const pages = []
          entry.pages = { contents: pages }
          entry.update = async ({ folder: to, ...rest }) => Object.assign(entry, rest, to ? { folder: folders.find(f => f.id === to) } : {})
          entry.createEmbeddedDocuments = async (_name, made) => made.map(p => { const page = doc(p); pages.push(page); return page })
          journal.push(entry)
          return entry
        },
      },
    },
  })
  return { journal, folders, page: name => journal.flatMap(e => e.pages.contents).find(p => p.name === name) }
}

test('in Foundry: files become pages, and edits travel both ways', async () => {
  const { journal, folders, page } = foundry()
  const tree = {
    'README.md': '# GM Journal\n',
    people: { 'bo.md': '# Bo\nsmith\n', '_template.md': '# Name\n' },
    scenes: { deck: { 'scene.md': '# Deck\n', 'deck.webp': 'x' } },
  }
  const folder = disk(tree)
  assert.deepEqual(await sync(folder), { toFoundry: 3, toFiles: 0, conflicts: [] })
  assert.deepEqual(journal.map(e => e.name).sort(), ['Party and index', 'People', 'Scene: Deck'])
  assert.ok(journal.every(e => e.ownership.default === 0))
  assert.deepEqual(await sync(folder), { toFoundry: 0, toFiles: 0, conflicts: [] })

  // Written at the table, and written in the file.
  page('Bo').text = { format: 2, markdown: '# Bo\nsmith, owes us' }
  tree.scenes.deck['scene.md'] = '# Deck\nflooded\n'
  assert.deepEqual(await sync(folder), { toFoundry: 1, toFiles: 1, conflicts: [] })
  assert.equal(tree.people['bo.md'], '# Bo\nsmith, owes us\n')
  assert.match(page('Deck').text.markdown, /flooded/)

  // A page made by hand in Foundry gets a file.
  const scene = journal.find(e => e.name === 'Scene: Deck')
  await scene.createEmbeddedDocuments('JournalEntryPage', [{ name: 'Moth Night', type: 'text', text: { format: 1, content: '<p>moths</p>\n\n<!-- -->\n\n' } }])
  await sync(folder)
  assert.equal(tree.scenes.deck.encounters['moth-night.md'], 'moths\n')

  // Both sides changed: the file wins, and the Foundry text is kept.
  page('Bo').text = { format: 2, markdown: '# Bo\ndead' }
  tree.people['bo.md'] = '# Bo\nalive\n'
  assert.deepEqual((await sync(folder)).conflicts, ['people/bo.conflict.md'])
  assert.equal(tree.people['bo.conflict.md'], '# Bo\ndead\n')
  assert.match(page('Bo').text.markdown, /alive/)
  assert.deepEqual(await sync(folder), { toFoundry: 0, toFiles: 0, conflicts: [] })

  await assert.rejects(sync(disk({ 'README.md': '# Underfoot' })), /not the campaign folder/)

  // Hotspots are written out, and the list never becomes a journal page.
  const spot = (name, link) => ({
    flags: { underfoot: { hotspot: { name, link, revealed: true } } },
    async update(change) { this.flags.underfoot.hotspot.link = change['flags.underfoot.hotspot.link'] },
  })
  const hall = spot('Ground floor Hall', '')
  game.scenes = { contents: [{ name: 'Home', drawings: { contents: [spot('Shed', 'missions'), {}, hall] } }] }
  globalThis.fromUuidSync = uuid => journal.find(e => e.uuid === uuid) && { documentName: 'JournalEntry', name: journal.find(e => e.uuid === uuid).name }
  await sync(folder)
  // A hotspot with nothing linked gets a hidden journal of its own name, and a file.
  const room = journal.find(e => e.name === 'Ground floor Hall')
  assert.deepEqual([room.folder.name, room.ownership.default], ['Rooms', 0])
  assert.equal(hall.flags.underfoot.hotspot.link, room.uuid)
  assert.equal(tree.rooms['ground-floor-hall.md'], '# Ground floor Hall\n')
  assert.match(tree['hotspots.md'], /\| Ground floor Hall \| yes \| JournalEntry: Ground floor Hall \|\n\| Shed \| yes \| Missions \|\n$/)
  // Written about in Foundry, it travels back; nothing is made twice.
  room.pages.contents[0].text = { format: 2, markdown: '# Ground floor Hall\nShoes.' }
  await sync(folder)
  assert.equal(tree.rooms['ground-floor-hall.md'], '# Ground floor Hall\nShoes.\n')
  assert.equal(journal.filter(e => e.name === 'Ground floor Hall').length, 1)

  // A file moved into a Level folder takes its journal there.
  tree.rooms.ground = { 'ground-floor-hall.md': tree.rooms['ground-floor-hall.md'] }
  delete tree.rooms['ground-floor-hall.md']
  await sync(folder)
  assert.equal(room.folder.name, 'Ground')
  assert.deepEqual(Object.keys(tree.rooms), ['ground'])
  // A journal dragged to another Level takes its file there.
  room.folder = folders.find(f => f.name === 'Basement')
  await sync(folder)
  assert.equal(tree.rooms.basement['ground-floor-hall.md'], '# Ground floor Hall\nShoes.\n')
  assert.deepEqual(tree.rooms.ground, {})
  assert.equal(journal.filter(e => e.name === 'Ground floor Hall').length, 1)

  // Delete a linked journal and it comes back in its Level, linked again.
  journal.splice(journal.indexOf(room), 1)
  await sync(folder)
  const again = journal.find(e => e.name === 'Ground floor Hall')
  assert.equal(again.folder.name, 'Basement')
  assert.equal(hall.flags.underfoot.hotspot.link, again.uuid)
  assert.deepEqual(await sync(folder), { toFoundry: 0, toFiles: 0, conflicts: [] })
  assert.ok(!journal.some(e => e.pages.contents.some(p => p.name === 'Hotspots')))
  assert.match(hotspotsPage([]), /None yet/)
})

test('the real campaign folder passes the folder check', () => {
  assert.match(readFileSync(new URL('../campaign/README.md', import.meta.url), 'utf8'), /^# GM Journal/)
  const walk = dir => readdirSync(dir).flatMap(name => {
    const path = `${dir}/${name}`
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
  assert.ok(walk('campaign').filter(p => wanted(p.slice('campaign/'.length))).length >= 7)
})
