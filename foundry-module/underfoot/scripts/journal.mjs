// The GM Journal inside Foundry: markdown pages in the journal folder "GM Journal", kept in step
// with the repo's `campaign/` folder. The GM picks that folder on their own computer; no file is
// served to anyone. Journals start hidden from Players. Those of `campaign/rooms/`, in the folder
// "Rooms" and its Level folders, are what Players read about a place, once the GM shares them.

import { MISSIONS, spotOf } from './hotspot-logic.mjs'
import { HOTSPOTS, LEVELS, atLevel, dirFor, entryFor, hotspotsPage, plan, roomPath, slug, titleOf, tidy, wanted } from './journal-logic.mjs'

const ID = 'underfoot'
const FOLDER = 'GM Journal'
const MARKDOWN = 2

// ---- The campaign folder on disk

export async function readFiles(folder, prefix = '') {
  const files = {}
  for await (const [name, handle] of folder.entries()) {
    const path = prefix + name
    if (handle.kind === 'directory') {
      if (!/^[_.]/.test(name)) Object.assign(files, await readFiles(handle, `${path}/`))
    } else if (wanted(path)) files[path] = await (await handle.getFile()).text()
  }
  return files
}

export async function writeFile(folder, path, text) {
  const parts = path.split('/')
  const name = parts.pop()
  for (const part of parts) folder = await folder.getDirectoryHandle(part, { create: true })
  const stream = await (await folder.getFileHandle(name, { create: true })).createWritable()
  await stream.write(`${text}\n`)
  await stream.close()
}

async function removeFile(folder, path) {
  const parts = path.split('/')
  const name = parts.pop()
  for (const part of parts) folder = await folder.getDirectoryHandle(part)
  await folder.removeEntry(name)
}

// ---- The journals

const toHtml = markdown => new showdown.Converter(CONST.SHOWDOWN_OPTIONS).makeHtml(markdown)
// Showdown puts an empty comment after each list when turning HTML back into markdown.
const fromHtml = html => new showdown.Converter(CONST.SHOWDOWN_OPTIONS).makeMarkdown(html).replace(/\n*<!-- -->\n*/g, '\n\n')
const markdownOf = page => page.text?.format === MARKDOWN && page.text.markdown
  ? page.text.markdown
  : fromHtml(page.text?.content ?? '')

const textData = text => ({ format: MARKDOWN, markdown: text, content: toHtml(text) })
const flags = (path, base) => ({ [ID]: { path, base } })

const findFolder = mark => game.folders.find(f => f.type === 'JournalEntry' && f.getFlag(ID, mark))
const ensureFolder = async (mark, name) => findFolder(mark)
  ?? Folder.implementation.create({ name, type: 'JournalEntry', flags: { [ID]: { [mark]: true } } })

const levelOf = entry => entry.folder?.getFlag(ID, 'level') ?? ''
const inRooms = entry => Boolean(entry.folder?.getFlag(ID, 'rooms') || levelOf(entry))
const levelFolder = level => game.folders.find(f => f.type === 'JournalEntry' && f.getFlag(ID, 'level') === level)

// The folder "Rooms", with one inside it for each Level.
async function ensureRooms() {
  const rooms = await ensureFolder('rooms', 'Rooms')
  for (const level of LEVELS) {
    if (levelFolder(level)) continue
    const name = level[0].toUpperCase() + level.slice(1)
    await Folder.implementation.create({ name, type: 'JournalEntry', folder: rooms.id, flags: { [ID]: { level } } })
  }
  return rooms
}

const dirOf = entry => entry.getFlag(ID, 'dir') ?? (inRooms(entry) ? `rooms/${slug(entry.name)}` : dirFor(entry.name))

const inJournals = entry => Boolean(entry.folder?.getFlag(ID, 'gmJournal')) || inRooms(entry)
const entryOfDir = dir => game.journal.find(e => inJournals(e) && dirOf(e) === dir)

function readPages() {
  return game.journal.filter(inJournals).flatMap(entry =>
    entry.pages.contents.filter(page => page.type === 'text').map(page => ({
      id: page.id, doc: page, entry, dir: dirOf(entry), name: page.name,
      path: page.getFlag(ID, 'path') ?? null, base: page.getFlag(ID, 'base'), text: markdownOf(page),
    })))
}

async function addPage(path, text) {
  const { dir, name, level } = entryFor(path)
  const room = dir.startsWith('rooms/')
  let entry = entryOfDir(dir)
  if (!entry) {
    const rooms = room && await ensureRooms()
    const folder = room ? (level ? levelFolder(level) : rooms) : await ensureFolder('gmJournal', FOLDER)
    entry = await JournalEntry.implementation.create({
      // A room's journal takes the title in its file, spelt as the hotspot is.
      name: room ? titleOf(path, text) : name, folder: folder.id, ownership: { default: 0 }, flags: { [ID]: { dir } },
    })
  }
  await entry.createEmbeddedDocuments('JournalEntryPage', [{
    name: titleOf(path, text), type: 'text', text: textData(text), flags: flags(path, text),
  }])
}

// What a hotspot's link is called.
function opens(link) {
  if (!link) return 'nothing'
  if (link === MISSIONS) return 'Missions'
  const target = fromUuidSync(link)
  if (!target) return '(gone)'
  const parent = target.documentName === 'JournalEntryPage' ? `${target.parent.name} › ` : ''
  return `${target.documentName}: ${parent}${target.name}`
}

const hotspotScenes = () => game.scenes.contents.map(scene => ({
  name: scene.name,
  spots: scene.drawings.contents.map(spotOf).filter(Boolean).map(spot => ({ ...spot, opens: opens(spot.link) })),
}))

// A room's file and journal agree on its Level. A journal in a Level folder moves the file there;
// otherwise the file's folder moves the journal. A file moved by hand is followed.
async function placeRooms(disk, files) {
  for (const page of readPages().filter(p => p.path?.startsWith('rooms/'))) {
    const { flat } = roomPath(page.path)
    let path = files[page.path] !== undefined ? page.path
      : Object.keys(files).find(file => roomPath(file).flat === flat) ?? page.path
    const level = levelOf(page.entry)
    if (level && files[path] !== undefined && roomPath(path).level !== level) {
      const to = atLevel(flat, level)
      if (files[to] === undefined) {
        // Written before the old one goes, so nothing is lost.
        await writeFile(disk, to, tidy(files[path]))
        await removeFile(disk, path)
        files[to] = files[path]
        delete files[path]
        path = to
      }
    } else if (!level && roomPath(path).level && page.entry.folder.getFlag(ID, 'rooms')) {
      await page.entry.update({ folder: levelFolder(roomPath(path).level).id })
    }
    if (path !== page.path) await page.doc.update({ flags: flags(path, page.base) })
  }
}

// Named hotspots with nothing linked, or a link that is gone: each gets the journal of its room.
const unlinked = () => (game.scenes?.contents ?? []).flatMap(scene => scene.drawings.contents).filter(drawing => {
  const spot = spotOf(drawing)
  return spot?.name && spot.link !== MISSIONS && (!spot.link || !fromUuidSync(spot.link))
})
const roomDir = drawing => `rooms/${slug(spotOf(drawing).name)}`

// Brings both sides into step, and says what moved.
export async function sync(disk) {
  const files = await readFiles(disk)
  if (!tidy(files['README.md']).startsWith('# GM Journal')) {
    throw new Error('that is not the campaign folder (its README.md starts "# GM Journal")')
  }
  await ensureFolder('gmJournal', FOLDER)
  const done = { toFoundry: 0, toFiles: 0, conflicts: [] }
  // A new room starts as a file with its title; the pass below makes its journal.
  const waiting = unlinked()
  for (const drawing of waiting) {
    const path = `${roomDir(drawing)}.md`
    if (Object.keys(files).some(file => roomPath(file).flat === path) || entryOfDir(roomDir(drawing))) continue
    files[path] = `# ${spotOf(drawing).name}`
    await writeFile(disk, path, files[path])
  }
  if (Object.keys(files).some(file => file.startsWith('rooms/'))) {
    await ensureRooms()
    await placeRooms(disk, files)
  }
  for (const step of plan(files, readPages())) {
    const { type, page, path, text } = step
    if (type === 'newPage') {
      await addPage(path, text)
      done.toFoundry++
    } else if (type === 'toPage') {
      await page.doc.update({ name: titleOf(path, text), text: textData(text), flags: flags(path, text) })
      done.toFoundry++
    } else if (type === 'toFile' || type === 'newFile') {
      await writeFile(disk, path, text)
      // A page made in Foundry becomes a markdown page, so later syncs compare like with like.
      await page.doc.update({ text: textData(text), flags: flags(path, text) })
      done.toFiles++
    } else if (type === 'mark') {
      await page.doc.update({ flags: flags(path, text) })
    } else {
      // The Foundry text is saved first, so nothing is lost if a later step fails.
      await writeFile(disk, step.copy, step.kept)
      await addPage(step.copy, step.kept)
      await page.doc.update({ name: titleOf(path, text), text: textData(text), flags: flags(path, text) })
      done.conflicts.push(step.copy)
    }
  }
  // Linking here shares nothing with Players.
  for (const drawing of waiting) {
    const entry = entryOfDir(roomDir(drawing))
    if (entry) await drawing.update({ [`flags.${ID}.hotspot.link`]: entry.uuid })
  }
  if (game.scenes) await writeFile(disk, HOTSPOTS, hotspotsPage(hotspotScenes()))
  return done
}

// ---- Choosing the folder, once

function store(mode, task) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('underfoot', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('handles')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const request = task(open.result.transaction('handles', mode).objectStore('handles'))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }
  })
}

async function campaignFolder() {
  if (!globalThis.showDirectoryPicker) {
    throw new Error('this window cannot open folders: open Foundry in Chrome or Edge at http://localhost:30000')
  }
  const kept = await store('readonly', s => s.get('campaign'))
  if (kept && (await kept.queryPermission({ mode: 'readwrite' }) === 'granted'
    || await kept.requestPermission({ mode: 'readwrite' }) === 'granted')) return kept
  ui.notifications.info('Choose the campaign folder of the Underfoot repo.')
  const picked = await showDirectoryPicker({ id: 'underfoot-campaign', mode: 'readwrite' })
  await store('readwrite', s => s.put(picked, 'campaign'))
  return picked
}

const forget = () => store('readwrite', s => s.delete('campaign'))

let running = false

export async function syncJournal() {
  if (!game.user.isGM) return ui.notifications.warn('Only the GM syncs the GM Journal.')
  if (running) return
  running = true
  try {
    const disk = await campaignFolder()
    const done = await sync(disk).catch(async error => {
      // A wrong or moved folder is asked for again next time.
      if (/not the campaign folder/.test(error.message) || error.name === 'NotFoundError') await forget()
      throw error
    })
    ui.notifications.info(`GM Journal synced: ${done.toFoundry} to Foundry, ${done.toFiles} to files.`)
    if (done.conflicts.length) {
      ui.notifications.warn(`Changed on both sides; your Foundry text is saved as ${done.conflicts.join(', ')}`, { permanent: true })
    }
    return done
  } catch (error) {
    if (error.name === 'AbortError') return
    console.error('underfoot | GM Journal not synced', error)
    ui.notifications.warn(`Underfoot: GM Journal not synced: ${error.message}`)
  } finally {
    running = false
  }
}

if (typeof Hooks !== 'undefined') {
  Hooks.once('ready', () => { Object.assign(game.modules.get(ID).api ??= {}, { syncJournal }) })
  // A button at the top of the Journal tab.
  Hooks.on('renderJournalDirectory', (_app, element) => {
    if (!game.user.isGM || element.querySelector('[data-underfoot-sync]')) return
    const row = element.querySelector('.header-actions')
    if (!row) return
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.underfootSync = ''
    button.innerHTML = '<i class="fa-solid fa-rotate" inert></i> Sync GM Journal'
    button.addEventListener('click', () => syncJournal())
    row.append(button)
  })
}
