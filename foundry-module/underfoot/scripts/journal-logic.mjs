// GM Journal sync rules, free of Foundry and files. Each .md file of `campaign/` is one journal page.
// `base` is the text both sides held at the last sync, and says which side has changed since.
// Nothing is ever deleted.

import { FLOORS, floorName } from './hotspot-logic.mjs'

export const tidy = text => String(text ?? '').replace(/\r\n?/g, '\n').replace(/\s+$/, '')

export const slug = name => String(name ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled'

const words = part => part.split('-').map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(' ')

// The list of hotspots, written from Foundry and never read back.
export const HOTSPOTS = 'hotspots.md'

// Templates, hidden files and the hotspot list stay out of Foundry.
export const wanted = path => path.endsWith('.md') && path !== HOTSPOTS && !path.split('/').some(part => /^[_.]/.test(part))

const cell = text => String(text).replace(/\|/g, '\\|')

// `scenes`: [{ name, spots: [{ name, revealed, opens, floor }] }]. Spots are grouped by floor.
export function hotspotsPage(scenes) {
  const table = spots => `| Hotspot | Players see it | Click opens |
|---|---|---|
${[...spots].sort((a, b) => a.name.localeCompare(b.name))
    .map(s => `| ${cell(s.name || '(no name)')} | ${s.revealed ? 'yes' : 'no'} | ${cell(s.opens)} |`).join('\n')}`
  const sections = scenes.filter(scene => scene.spots.length).map(scene => {
    const floors = [...FLOORS, ''].map(floor => [floor, scene.spots.filter(s => (s.floor ?? '') === floor)]).filter(([, spots]) => spots.length)
    // A scene with no floors is one table.
    const body = floors.length === 1 && !floors[0][0]
      ? table(floors[0][1])
      : floors.map(([floor, spots]) => `### ${floorName(floor)}\n\n${table(spots)}`).join('\n\n')
    return `## ${scene.name}\n\n${body}`
  })
  return `# Hotspots

*Written by Sync GM Journal from Foundry. Changes made here are lost.*

${sections.join('\n\n') || 'None yet.'}`
}

const VILLAGES = 'villages'

// The folders of `rooms/`, one per Level of the House. Upstairs is the upper Level.
export const LEVELS = ['upstairs', 'ground', 'basement', 'garden']

// `rooms/ground/kitchen.md` and `rooms/kitchen.md` are the same room: its Level, and its path without.
export function roomPath(path) {
  const parts = path.split('/')
  const level = parts[0] === 'rooms' && parts.length > 2 && LEVELS.includes(parts[1]) ? parts.splice(1, 1)[0] : ''
  return { level, flat: parts.join('/') }
}
export const atLevel = (flat, level) => level ? flat.replace(/^rooms\//, `rooms/${level}/`) : flat

// The journal a file belongs in: one per top folder, one per Scene, one per room.
export function entryFor(path) {
  const { level, flat } = roomPath(path)
  const parts = flat.split('/')
  if (parts[0] === 'rooms' && parts.length > 1) {
    const stem = parts[1].replace(/\.md$/, '')
    return { dir: `rooms/${stem}`, name: words(stem), level }
  }
  if (parts.length === 1) return { dir: '', name: 'Party and index' }
  if (parts[0] === 'scenes' && parts.length > 2) return { dir: `scenes/${parts[1]}`, name: `Scene: ${words(parts[1])}` }
  // What a traveller sees in a Village: its own journal, kept under places/.
  if (parts[0] === 'places' && parts[1] === VILLAGES && parts.length > 2) return { dir: VILLAGES, name: 'Villages' }
  return { dir: parts[0], name: words(parts[0]) }
}

// The folder of a journal the GM made by hand.
export const dirFor = name => /^scene:/i.test(name) ? `scenes/${slug(name.slice(6))}` : slug(name)

// A free path for a page made in Foundry. In a Scene's journal it is an Encounter.
export function pathFor(dir, name, taken) {
  const folder = dir.startsWith('scenes/') ? `${dir}/encounters` : dir === VILLAGES ? `places/${VILLAGES}` : dir
  const stem = (folder ? `${folder}/` : '') + slug(name)
  let path = `${stem}.md`
  for (let n = 2; taken.has(path); n++) path = `${stem}-${n}.md`
  return path
}

export const titleOf = (path, text) => tidy(text).match(/^#\s+(.+)$/m)?.[1].replace(/\*/g, '').trim()
  || words(path.split('/').pop().replace(/\.md$/, ''))

// Where copies of the campaign's pictures go, below Foundry's Data folder.
export const PICTURES = 'underfoot/pictures'

const PICTURE = /(!\[[^\]]*\]\(\s*<?)([^)>\s]+)/g

// The pictures a page shows by a path beside its file: not a web address, nor a Foundry path.
const beside = link => !/^([a-z]+:|\/|underfoot\/)/i.test(link)
export const pictures = text => [...String(text).matchAll(PICTURE)].map(match => match[2]).filter(beside)

// Where such a link lands in the campaign folder, from the page's own file. Nothing if outside it.
export function linked(page, link) {
  const parts = page.split('/').slice(0, -1)
  for (const part of decodeURIComponent(link).split('/')) {
    if (part === '..') { if (!parts.length) return null; parts.pop() }
    else if (part !== '.') parts.push(part)
  }
  return parts.join('/')
}

// The link from a page's file to a place in the campaign folder.
export function linkTo(page, target) {
  const here = page.split('/').slice(0, -1), there = target.split('/')
  while (here.length && here[0] === there[0]) { here.shift(); there.shift() }
  return encodeURI([...here.map(() => '..'), ...there].join('/'))
}

const relink = (text, change) => String(text).replace(PICTURE, (all, start, link) => start + (change(link) ?? link))

// Foundry cannot see the repo: a page points at the copy, its file at the picture beside it.
export const served = (text, page) => relink(text, link => {
  const target = beside(link) && linked(page, link)
  return target ? encodeURI(`${PICTURES}/${target}`) : null
})
export const unserved = (text, page) => relink(text, link =>
  link.startsWith(`${PICTURES}/`) ? linkTo(page, decodeURIComponent(link.slice(PICTURES.length + 1))) : null)

// A file moved elsewhere still finds its pictures.
export const moved = (text, from, to) => relink(text, link => {
  const target = beside(link) && linked(from, link)
  return target ? linkTo(to, target) : null
})

// What to do, from the files ({ path: text }) and the pages ([{ id, path, dir, name, text, base }]).
// toPage: file to page. toFile: page to file. newPage, newFile: the other side is missing.
// mark: both agree, remember it. conflict: both changed; the file wins and the page's text is kept as `copy`.
export function plan(files, pages) {
  const actions = []
  const taken = new Set(Object.keys(files))
  const claimed = new Set()
  const unplaced = []

  for (const page of pages) {
    // A copied page carries its original's path; only the first keeps it.
    if (!page.path || claimed.has(page.path)) { unplaced.push(page); continue }
    claimed.add(page.path)
    const mine = tidy(page.text)
    if (!Object.hasOwn(files, page.path)) {
      taken.add(page.path)
      actions.push({ type: 'newFile', page, path: page.path, text: mine })
      continue
    }
    const file = tidy(files[page.path])
    const step = { page, path: page.path }
    if (file === mine) { if (page.base !== file) actions.push({ type: 'mark', ...step, text: file }) }
    else if (file === page.base) actions.push({ type: 'toFile', ...step, text: mine })
    else if (mine === page.base) actions.push({ type: 'toPage', ...step, text: file })
    else {
      const stem = page.path.replace(/\.md$/, '')
      let copy = `${stem}.conflict.md`
      for (let n = 2; taken.has(copy); n++) copy = `${stem}.conflict-${n}.md`
      taken.add(copy)
      actions.push({ type: 'conflict', ...step, text: file, kept: mine, copy })
    }
  }
  for (const page of unplaced) {
    const path = pathFor(page.dir, page.name, taken)
    taken.add(path)
    const text = tidy(page.text) || `# ${page.name}`
    actions.push({ type: 'newFile', page, path, text })
  }
  for (const path of Object.keys(files).sort()) {
    if (!claimed.has(path)) actions.push({ type: 'newPage', path, text: tidy(files[path]) })
  }
  return actions
}
