// node --test tools/journal.test.mjs

import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { entryFor, hotspotsPage, linked, moved, pictures, served, unserved, pathFor, plan, titleOf, wanted } from '../foundry-module/underfoot/scripts/journal-logic.mjs'
import { shareRooms, sync, syncHomePicture } from '../foundry-module/underfoot/scripts/journal.mjs'

test('templates and pictures stay out; files group into journals', () => {
  assert.ok(wanted('people/old-bodkin.md'))
  for (const path of ['people/_template.md', 'scenes/_template/scene.md', 'scenes/deck/deck.webp']) assert.ok(!wanted(path))
  assert.deepEqual(entryFor('party.md'), { dir: '', name: 'Party and index' })
  assert.deepEqual(entryFor('people/a.md'), { dir: 'people', name: 'People' })
  assert.deepEqual(entryFor('scenes/old-deck/encounters/a.md'), { dir: 'scenes/old-deck', name: 'Scene: Old Deck' })
  assert.equal(pathFor('scenes/deck', 'Wētā at Night!', new Set()), 'scenes/deck/encounters/weta-at-night.md')
  assert.equal(pathFor('people', 'Ann', new Set(['people/ann.md'])), 'people/ann-2.md')
  assert.deepEqual(entryFor('places/villages/boxtown.md'), { dir: 'villages', name: 'Villages' })
  assert.deepEqual(entryFor('places/boxtown.md'), { dir: 'places', name: 'Places' })
  assert.equal(pathFor('villages', 'Boxtown', new Set()), 'places/villages/boxtown.md')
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
  getFile: async () => ({ text: async () => tree[name], arrayBuffer: async () => new TextEncoder().encode(tree[name]).buffer }),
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
          entry.update = async ({ folder: to, 'ownership.default': level, ...rest }) => {
            if (level !== undefined) entry.ownership = { default: level }
            Object.assign(entry, rest, to ? { folder: folders.find(f => f.id === to) } : {})
          }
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
  assert.deepEqual(await sync(folder), { toFoundry: 3, toFiles: 0, conflicts: [], home: false })
  assert.deepEqual(journal.map(e => e.name).sort(), ['Party and index', 'People', 'Scene: Deck'])
  assert.ok(journal.every(e => e.ownership.default === 0))
  assert.deepEqual(await sync(folder), { toFoundry: 0, toFiles: 0, conflicts: [], home: false })

  // Written at the table, and written in the file.
  page('Bo').text = { format: 2, markdown: '# Bo\nsmith, owes us' }
  tree.scenes.deck['scene.md'] = '# Deck\nflooded\n'
  assert.deepEqual(await sync(folder), { toFoundry: 1, toFiles: 1, conflicts: [], home: false })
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
  assert.deepEqual(await sync(folder), { toFoundry: 0, toFiles: 0, conflicts: [], home: false })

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
  assert.deepEqual(await sync(folder), { toFoundry: 0, toFiles: 0, conflicts: [], home: false })
  assert.ok(!journal.some(e => e.pages.contents.some(p => p.name === 'Hotspots')))
  assert.match(hotspotsPage([]), /None yet/)

  // Share Rooms reaches the room journals only.
  Object.assign(game, { user: { isGM: true } })
  Object.assign(globalThis, { ui: { notifications: { info() {}, warn() {} } } })
  const shown = () => journal.filter(e => e.ownership.default === 2).map(e => e.name)
  assert.equal(await shareRooms(true), 1)
  assert.deepEqual(shown(), ['Ground floor Hall'])
  assert.equal(await shareRooms(false), 1)
  assert.deepEqual(shown(), [])
})

test('the real campaign folder passes the folder check', () => {
  assert.match(readFileSync(new URL('../campaign/README.md', import.meta.url), 'utf8'), /^# GM Journal/)
  const walk = dir => readdirSync(dir).flatMap(name => {
    const path = `${dir}/${name}`
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
  assert.ok(walk('campaign').filter(p => wanted(p.slice('campaign/'.length))).length >= 7)
})

test('pictures beside a file are found; web and Foundry paths are left alone', () => {
  const text = '![a](image/x/1.jpg)\n![b](https://x/y.png) ![c](/icons/d.svg) ![d](<../map.png>)'
  assert.deepEqual(pictures(text), ['image/x/1.jpg', '../map.png'])
  assert.equal(linked('rooms/garden/a.md', 'image/x/1.jpg'), 'rooms/garden/image/x/1.jpg')
  assert.equal(linked('rooms/garden/a.md', '../b%20c.png'), 'rooms/b c.png')
  assert.equal(linked('party.md', '../secret.png'), null)

  // To the page and back again, and a file moved to another Level still finds its picture.
  const page = 'rooms/garden/a.md', source = '# A\n![x](image/a/1.jpg)\n![y](underfoot/rooms/b.webp) ![z](../map.png)'
  const shown = served(source, page)
  assert.match(shown, /\(underfoot\/pictures\/rooms\/garden\/image\/a\/1\.jpg\)/)
  assert.match(shown, /\(underfoot\/rooms\/b\.webp\) !\[z\]\(underfoot\/pictures\/rooms\/map\.png\)/)
  assert.equal(unserved(shown, page), source)
  assert.match(moved(source, page, 'rooms/ground/a.md'), /\(\.\.\/garden\/image\/a\/1\.jpg\)/)
})

test('the Home picture is copied in under a hash name and set on the Home scene, once', async () => {
  const tree = { scenes: { home: { 'home.jpg': 'picture one' } } }
  const level = { background: { src: 'Scenes/home/home.jpg' }, async update(change) { this.background.src = change['background.src'] } }
  const sent = []
  Object.assign(globalThis, {
    game: { scenes: { contents: [{ getFlag: (_scope, key) => key === 'home', levels: { contents: [level] } }] } },
    foundry: { applications: { apps: { FilePicker: { implementation: {
      createDirectory: async () => {},
      upload: async (_source, dir, file) => { sent.push(`${dir}/${file.name}`) },
    } } } } },
    fetch: async () => ({ ok: false }),
  })
  assert.equal(await syncHomePicture(disk(tree)), true)
  assert.match(level.background.src, /^Scenes\/home\/home-[0-9a-f]{8}\.jpg$/)
  assert.deepEqual(sent, [level.background.src])
  // Unchanged: nothing more is sent. Changed: a new name.
  assert.equal(await syncHomePicture(disk(tree)), false)
  const first = level.background.src
  tree.scenes.home['home.jpg'] = 'picture two'
  assert.equal(await syncHomePicture(disk(tree)), true)
  assert.notEqual(level.background.src, first)
})
