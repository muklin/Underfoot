// Hotspot rules, free of the canvas. A hotspot is a traced Drawing carrying a flag.
// Players get nothing from it until the GM reveals it.

export const ID = 'underfoot'
export const FLAG = 'hotspot'
export const GOLD = '#ffcc55'
// The link that opens the Missions of the place the hotspot names.
export const MISSIONS = 'missions'

export const spotOf = drawing => drawing.flags?.[ID]?.[FLAG] ?? null

export const shows = (spot, user) => Boolean(spot) && (user.isGM || spot.revealed === true)

// The traced area, in the drawing's own coordinates.
export function areaOf({ shape }) {
  const { type, width, height, radius, points } = shape
  if (type === 'p') return { kind: 'polygon', points: [...points], ...boundsOf(points) }
  if (type === 'c') return { kind: 'circle', radius, left: -radius, top: -radius, width: 2 * radius, height: 2 * radius }
  return { kind: type === 'e' ? 'ellipse' : 'rectangle', left: 0, top: 0, width, height }
}

function boundsOf(points) {
  const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2 === 1)
  const left = Math.min(...xs), top = Math.min(...ys)
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

// The change that makes a drawing a hotspot. The drawing is hidden, so Players never see the trace.
export const marked = form => ({
  hidden: true,
  [`flags.${ID}.${FLAG}`]: {
    name: String(form.name ?? '').trim(),
    link: form.link || '',
    colour: form.colour || GOLD,
    picture: form.picture || '',
    sound: form.sound || '',
    revealed: Boolean(form.revealed),
  },
})

const NOTHING = 'Nothing to see here yet.'

// Opens what a hotspot links to, with the rights of the User who clicked.
export async function follow(spot, { user, resolve, warn, board }) {
  if (!spot.link) return null
  if (spot.link === MISSIONS) return await board(spot.name), null
  const target = await resolve(spot.link)
  if (!target) return warn(user.isGM ? `Hotspot "${spot.name}": its link is gone.` : NOTHING), null
  const may = level => user.isGM || target.testUserPermission(user, level)
  switch (target.documentName) {
    case 'Scene':
      if (!may('LIMITED') && !target.active) return warn(NOTHING), null
      await target.view()
      break
    case 'Macro':
      await target.execute({ hotspot: spot })
      break
    case 'JournalEntryPage':
      if (!may('OBSERVER')) return warn(NOTHING), null
      target.parent.sheet.render(true, { pageId: target.id })
      break
    default:
      if (!may('OBSERVER')) return warn(NOTHING), null
      target.sheet.render(true)
  }
  return target
}

const OBSERVER = 2
const INHERIT = -1

// Shares a linked journal or page with all Players, and says whether anything changed. A page is
// shared alone: its journal opens to Players, and the other pages keep what they had.
export async function share(target) {
  if (target.documentName === 'JournalEntry') {
    if (target.ownership.default >= OBSERVER) return false
    await target.update({ 'ownership.default': OBSERVER })
    return true
  }
  if (target.documentName !== 'JournalEntryPage') return false
  const entry = target.parent
  const had = entry.ownership.default
  const own = target.ownership?.default ?? INHERIT
  if (had >= OBSERVER && (own === INHERIT || own >= OBSERVER)) return false
  if (own < OBSERVER) await target.update({ 'ownership.default': OBSERVER })
  if (had < OBSERVER) {
    const others = entry.pages.contents.filter(page => page.id !== target.id && (page.ownership?.default ?? INHERIT) === INHERIT)
    if (others.length) {
      await entry.updateEmbeddedDocuments('JournalEntryPage', others.map(page => ({ _id: page.id, 'ownership.default': had })))
    }
    await entry.update({ 'ownership.default': OBSERVER })
  }
  return true
}

// True when some Player could not open the link. Scenes and macros are judged the same way as follow.
export function shutToPlayers(target, users) {
  const level = target.documentName === 'Scene' ? 'LIMITED' : 'OBSERVER'
  if (target.documentName === 'Scene' && target.active) return false
  return users.some(user => !user.isGM && !target.testUserPermission(user, level))
}
