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

// A traced polygon's corners on the scene, turned as the drawing is, without the closing repeat.
export function outlineOf({ x, y, rotation = 0, shape }) {
  const { points, width, height } = shape
  const cos = Math.cos(rotation * Math.PI / 180), sin = Math.sin(rotation * Math.PI / 180)
  const corners = []
  for (let i = 0; i < points.length; i += 2) {
    const dx = points[i] - width / 2, dy = points[i + 1] - height / 2
    corners.push([x + width / 2 + dx * cos - dy * sin, y + height / 2 + dx * sin + dy * cos])
  }
  const [first] = corners, last = corners.at(-1)
  if (corners.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01) corners.pop()
  return corners
}

// The change that gives a drawing those corners: a closed polygon, no longer turned.
export function shapeFrom(corners) {
  const round = n => Math.round(n * 100) / 100
  const xs = corners.map(c => c[0]), ys = corners.map(c => c[1])
  const x = round(Math.min(...xs)), y = round(Math.min(...ys))
  return {
    x, y, rotation: 0,
    shape: {
      type: 'p', width: Math.ceil(Math.max(...xs) - x), height: Math.ceil(Math.max(...ys) - y),
      points: [...corners, corners[0]].flatMap(([px, py]) => [round(px - x), round(py - y)]),
    },
  }
}

// The floors hotspots are listed by, top down, and the garden.
export const FLOORS = ['upstairs', 'ground', 'basement', 'garden']
export const floorName = floor => floor ? floor[0].toUpperCase() + floor.slice(1) : 'Other'

const cornersOf = drawing => {
  const { shape, x, y } = drawing
  if (shape?.type === 'p') return outlineOf(drawing)
  return shape ? [[x, y], [x + shape.width, y], [x + shape.width, y + shape.height], [x, y + shape.height]] : []
}
const holds = (corners, [x, y]) => corners.reduce((hit, [x1, y1], i) => {
  const [x2, y2] = corners[(i + 1) % corners.length]
  return (y1 > y) !== (y2 > y) && x < x1 + (y - y1) * (x2 - x1) / (y2 - y1) ? !hit : hit
}, false)

// The floor of each drawing's hotspot: that of its room journal. One with none, such as a Village,
// takes the floor of the room it lies in. `journals` are looked up by name for other links.
export function floorsOf(drawings, { resolve = () => null, journals = [] } = {}) {
  const level = entry => entry?.folder?.getFlag?.(ID, 'level') ?? ''
  const own = drawings.map(drawing => {
    const spot = spotOf(drawing)
    if (!spot) return ''
    const target = spot.link && spot.link !== MISSIONS ? resolve(spot.link) : null
    return level(target?.documentName === 'JournalEntryPage' ? target.parent : target)
      || level(journals.find(entry => entry.name === spot.name && level(entry)))
  })
  const rooms = drawings.map((drawing, i) => ({ floor: own[i], corners: own[i] ? cornersOf(drawing) : [] })).filter(room => room.floor)
  return drawings.map((drawing, i) => {
    if (own[i] || !spotOf(drawing)) return own[i]
    const corners = cornersOf(drawing)
    if (!corners.length) return ''
    const centre = [0, 1].map(axis => corners.reduce((sum, c) => sum + c[axis], 0) / corners.length)
    return rooms.find(room => holds(room.corners, centre))?.floor ?? ''
  })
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
      await target.parent.sheet.render(true, { pageId: target.id })
      break
    default:
      if (!may('OBSERVER')) return warn(NOTHING), null
      await target.sheet.render(true)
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
