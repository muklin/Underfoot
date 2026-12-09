// GM Journal sync rules, free of Foundry and files. Each .md file of `campaign/` is one journal page.
// `base` is the text both sides held at the last sync, and says which side has changed since.
// Nothing is ever deleted.

export const tidy = text => String(text ?? '').replace(/\r\n?/g, '\n').replace(/\s+$/, '')

export const slug = name => String(name ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled'

const words = part => part.split('-').map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(' ')

// The list of hotspots, written from Foundry and never read back.
export const HOTSPOTS = 'hotspots.md'

// Templates, hidden files and the hotspot list stay out of Foundry.
export const wanted = path => path.endsWith('.md') && path !== HOTSPOTS && !path.split('/').some(part => /^[_.]/.test(part))

const cell = text => String(text).replace(/\|/g, '\\|')

// `scenes`: [{ name, spots: [{ name, revealed, opens }] }].
export function hotspotsPage(scenes) {
  const tables = scenes.filter(scene => scene.spots.length).map(scene => `## ${scene.name}

| Hotspot | Players see it | Click opens |
|---|---|---|
${[...scene.spots].sort((a, b) => a.name.localeCompare(b.name))
    .map(s => `| ${cell(s.name || '(no name)')} | ${s.revealed ? 'yes' : 'no'} | ${cell(s.opens)} |`).join('\n')}`)
  return `# Hotspots

*Written by Sync GM Journal from Foundry. Changes made here are lost.*

${tables.join('\n\n') || 'None yet.'}`
}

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
  return { dir: parts[0], name: words(parts[0]) }
}

// The folder of a journal the GM made by hand.
export const dirFor = name => /^scene:/i.test(name) ? `scenes/${slug(name.slice(6))}` : slug(name)

// A free path for a page made in Foundry. In a Scene's journal it is an Encounter.
export function pathFor(dir, name, taken) {
  const folder = dir.startsWith('scenes/') ? `${dir}/encounters` : dir
  const stem = (folder ? `${folder}/` : '') + slug(name)
  let path = `${stem}.md`
  for (let n = 2; taken.has(path); n++) path = `${stem}-${n}.md`
  return path
}

export const titleOf = (path, text) => tidy(text).match(/^#\s+(.+)$/m)?.[1].replace(/\*/g, '').trim()
  || words(path.split('/').pop().replace(/\.md$/, ''))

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
