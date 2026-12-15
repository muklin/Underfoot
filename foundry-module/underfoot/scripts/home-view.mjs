// The Home scene on screen: the map is fitted to the window, and the Schedule is painted on it,
// bottom right, under any window. A Player joins or leaves a Mission there; its heading opens the
// Schedule window.

import { pending, schedule } from './missions-logic.mjs'
import { begin, board, openSchedule, people, toggle } from './missions.mjs'

// The panel, in the picture's own measure: bare floor below the garden.
export const PANEL = { x: 1078, y: 482, width: 254, height: 262 }
const ROWS = 5

const short = (text, most) => text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text

// What the panel says: an Encounter, then who is playing and how many more are needed. Given a
// Player, each line also says what its button joins and whether they are in already.
export function panelRows(lines, userId) {
  const rows = lines.slice(0, ROWS).map((line, at) => ({
    title: short(`${pending(line) ? '' : `${at + 1}. `}${line.title}`, userId ? 26 : 34),
    pending: pending(line),
    ...(line.random ? { random: line.id } : {}),
    ...(userId && line.mission ? { mission: line.mission.id, mine: line.joined.some(u => u.id === userId) } : {}),
    note: line.random ? `Now, at ${line.place}` : short(`Playing: ${line.joined.map(u => u.name).join(', ')}${line.short ? ` (needs ${line.short} more)` : ''}`, 46),
  }))
  if (lines.length > ROWS) rows.push({ title: `and ${lines.length - ROWS} more`, note: '', more: true })
  return rows
}

// The zoom and centre that fit the map into the part of the window no toolbar covers.
export function fit(map, view, free) {
  const scale = Math.min((free.right - free.left) / map.width, (free.bottom - free.top) / map.height) * 0.98
  return {
    scale,
    x: map.x + map.width / 2 - ((free.left + free.right) / 2 - view.width / 2) / scale,
    y: map.y + map.height / 2 - ((free.top + free.bottom) / 2 - view.height / 2) / scale,
  }
}

let panel = null

const onHome = () => Boolean(canvas?.ready && canvas.scene?.getFlag('underfoot', 'home'))

function clear() {
  if (panel && !panel.destroyed) panel.destroy({ children: true })
  panel = null
}

function words(text, size, colour, x, y) {
  const style = CONFIG.canvasTextStyle.clone()
  Object.assign(style, { fontSize: size, fill: colour, strokeThickness: 2, align: 'left' })
  const made = new foundry.canvas.containers.PreciseText(text, style)
  made.position.set(x, y)
  return made
}

// Words that start something on a second click within a moment.
function doubleClickable(made, run) {
  let last = 0
  return clickable(made, () => {
    const now = Date.now()
    const twice = now - last < 450
    last = twice ? 0 : now
    return twice ? run() : null
  })
}

// Words that can be clicked. A click on a window lying over the canvas is not for us.
function clickable(made, run) {
  made.eventMode = 'static'
  made.cursor = 'pointer'
  made.on('pointerdown', event => { if (event.button === 0) event.stopPropagation() })
  made.on('pointertap', event => {
    if (event.button !== 0 || (event.nativeEvent && event.nativeEvent.target.id !== canvas.app.view.id)) return
    Promise.resolve(run()).catch(error => ui.notifications.warn(`Underfoot: ${error.message}`))
  })
  return made
}

function paint() {
  clear()
  if (!onHome()) return
  const { x, y, width, height } = PANEL
  panel = canvas.interface.addChild(new PIXI.Container())
  panel.position.set(x, y)
  panel.zIndex = 600
  panel.eventMode = 'passive'
  const back = panel.addChild(new PIXI.Graphics())
  back.lineStyle(1.5, 0xffcc55, 0.8).beginFill(0x0b0a10, 0.82).drawRoundedRect(0, 0, width, height, 8).endFill()
  panel.addChild(clickable(words('Schedule', 20, '#ffcc55', 12, 8), openSchedule))
  const rows = panelRows(schedule(board(), people()), game.user.isGM ? null : game.user.id)
  let down = 34
  const draw = line => {
    const title = words(line.title, 13, '#ffffff', 12, down)
    panel.addChild(line.random && game.user.isGM ? doubleClickable(title, () => begin(line.random)) : title)
    if (line.note) panel.addChild(words(line.note, 11, '#bbbbbb', 24, down + 15))
    if (line.mission) panel.addChild(clickable(words(line.mine ? 'Leave' : 'Join', 13, '#ffcc55', width - 46, down), () => toggle('commits', line.mission)))
    down += 31
  }
  for (const [heading, waiting] of [['Confirmed', false], ['Pending', true]]) {
    panel.addChild(words(heading, 13, '#ffcc55', 12, down))
    down += 18
    const mine = rows.filter(line => !line.more && line.pending === waiting)
    mine.forEach(draw)
    if (mine.length) continue
    panel.addChild(words('none', 11, '#999999', 24, down))
    down += 17
  }
  rows.filter(line => line.more).forEach(draw)
}

function fitHome() {
  if (!onHome()) return
  const edge = (selector, side, fallback) => {
    const box = document.querySelector(selector)?.getBoundingClientRect()
    return box?.width ? box[side] : fallback
  }
  const view = { width: window.innerWidth, height: window.innerHeight }
  const free = {
    left: edge('#scene-controls', 'right', 0), right: edge('#sidebar', 'left', view.width),
    top: 0, bottom: edge('#hotbar', 'top', view.height),
  }
  const { sceneX, sceneY, sceneWidth, sceneHeight } = canvas.dimensions
  canvas.pan(fit({ x: sceneX, y: sceneY, width: sceneWidth, height: sceneHeight }, view, free))
}

if (typeof Hooks !== 'undefined') {
  Hooks.on('canvasReady', () => { fitHome(); paint() })
  Hooks.on('canvasTearDown', clear)
  Hooks.on('underfoot.missions', () => { if (onHome()) paint() })
}
