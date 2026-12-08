// The GM Journal inside Foundry: markdown pages in the journal folder "GM Journal", kept in step
// with the repo's `campaign/` folder. The GM picks that folder on their own computer; no file is
// served to anyone. Journals are hidden from Players.

import { dirFor, entryFor, plan, titleOf, tidy, wanted } from './journal-logic.mjs'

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

// ---- The journals

const toHtml = markdown => new showdown.Converter(CONST.SHOWDOWN_OPTIONS).makeHtml(markdown)
const markdownOf = page => page.text?.format === MARKDOWN && page.text.markdown
  ? page.text.markdown
  : new showdown.Converter(CONST.SHOWDOWN_OPTIONS).makeMarkdown(page.text?.content ?? '')

const textData = text => ({ format: MARKDOWN, markdown: text, content: toHtml(text) })
const flags = (path, base) => ({ [ID]: { path, base } })

async function rootFolder() {
  return game.folders.find(f => f.type === 'JournalEntry' && f.getFlag(ID, 'gmJournal'))
    ?? Folder.implementation.create({ name: FOLDER, type: 'JournalEntry', flags: { [ID]: { gmJournal: true } } })
}

const dirOf = entry => entry.getFlag(ID, 'dir') ?? dirFor(entry.name)

function readPages(folder) {
  return game.journal.filter(entry => entry.folder?.id === folder.id).flatMap(entry =>
    entry.pages.contents.filter(page => page.type === 'text').map(page => ({
      id: page.id, doc: page, dir: dirOf(entry), name: page.name,
      path: page.getFlag(ID, 'path') ?? null, base: page.getFlag(ID, 'base'), text: markdownOf(page),
    })))
}

async function addPage(folder, path, text) {
  const { dir, name } = entryFor(path)
  let entry = game.journal.find(e => e.folder?.id === folder.id && dirOf(e) === dir)
  entry ??= await JournalEntry.implementation.create({
    name, folder: folder.id, ownership: { default: 0 }, flags: { [ID]: { dir } },
  })
  await entry.createEmbeddedDocuments('JournalEntryPage', [{
    name: titleOf(path, text), type: 'text', text: textData(text), flags: flags(path, text),
  }])
}

// Brings both sides into step, and says what moved.
export async function sync(disk) {
  const files = await readFiles(disk)
  if (!tidy(files['README.md']).startsWith('# GM Journal')) {
    throw new Error('that is not the campaign folder (its README.md starts "# GM Journal")')
  }
  const folder = await rootFolder()
  const done = { toFoundry: 0, toFiles: 0, conflicts: [] }
  for (const step of plan(files, readPages(folder))) {
    const { type, page, path, text } = step
    if (type === 'newPage') {
      await addPage(folder, path, text)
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
      await addPage(folder, step.copy, step.kept)
      await page.doc.update({ name: titleOf(path, text), text: textData(text), flags: flags(path, text) })
      done.conflicts.push(step.copy)
    }
  }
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
