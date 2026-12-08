// The Home scene: the world map, shown as a cutaway dollhouse of the House. It carries the party's
// status and its missions, each a journal the GM reveals once the Players have found it.
// Made once, empty until its picture is set (Scene configuration). Nothing else is changed.

export const ID = 'underfoot'

// For now: docs/RawMaps/House Floors/World map options/House map.jpg, copied to Foundry's Data folder.
export const PICTURE = { src: 'Scenes/home/home.jpg', width: 1041, height: 1008 }

// Pins sit near the top left, as fractions of the picture.
const PAGES = [
  { name: 'Status', x: 0.06, y: 0.08, text: '<p>How things stand, as far as the Players know. The GM keeps this page.</p>' },
  { name: 'Missions', x: 0.06, y: 0.18, text: '<p>The missions the Players have found.</p>' },
]

export const homeJournal = page => ({
  name: `Home: ${page.name}`,
  ownership: { default: 0 },
  pages: [{ name: page.name, type: 'text', text: { content: page.text, format: 1 } }],
  flags: { [ID]: { home: page.name } },
})

export const homeScene = entries => ({
  name: 'Home',
  navigation: true,
  navName: 'Home',
  levels: [{ name: 'Home', background: { src: PICTURE.src } }],
  width: PICTURE.width,
  height: PICTURE.height,
  padding: 0,
  grid: { type: 0 },
  tokenVision: false,
  notes: PAGES.map((page, i) => ({
    entryId: entries[i].id, x: Math.round(page.x * PICTURE.width), y: Math.round(page.y * PICTURE.height),
    text: page.name, iconSize: 50,
    texture: { src: 'icons/svg/book.svg' },
  })),
  flags: { [ID]: { home: true } },
})

// Makes the Home scene and its two journals, unless a scene is already marked as Home.
// A Home scene with no picture is given the current one; a picture someone set is kept.
export async function ensureHome({
  scenes = game.scenes,
  createJournal = data => JournalEntry.implementation.create(data),
  createScene = data => Scene.implementation.create(data),
} = {}) {
  const home = scenes.find(scene => scene.getFlag(ID, 'home'))
  if (home) {
    // In Foundry 14 the picture belongs to the scene's first Level, not to the scene.
    const level = home.levels?.contents?.[0]
    if (level && !level.background?.src) {
      await level.update({ background: { src: PICTURE.src } })
      if (home.width !== PICTURE.width || home.height !== PICTURE.height) {
        await home.update({ width: PICTURE.width, height: PICTURE.height })
      }
    }
    return null
  }
  const entries = []
  for (const page of PAGES) entries.push(await createJournal(homeJournal(page)))
  return createScene(homeScene(entries))
}

if (typeof Hooks !== 'undefined') {
  // One Gamemaster does it, once.
  Hooks.once('ready', () => {
    if (game.users.activeGM?.id !== game.user.id) return
    ensureHome().catch(error => {
      console.error('underfoot | no Home scene made', error)
      ui.notifications.warn(`Underfoot: no Home scene made: ${error.message}`)
    })
  })
}
