// Edit points: reshapes a hotspot's outline on the canvas. Drag a dot to move it, drag a small dot
// to add one, right-click or Shift-click a dot to remove it. Each change is saved at once.

import { outlineOf, shapeFrom, spotOf } from './hotspot-logic.mjs'

const GOLD = 0xffcc55
let editing = null

function dot([x, y], radius, down) {
  const handle = new PIXI.Graphics()
  handle.lineStyle(radius / 4, 0x000000, 1).beginFill(GOLD, 1).drawCircle(0, 0, radius).endFill()
  handle.position.set(x, y)
  handle.eventMode = 'static'
  handle.cursor = 'grab'
  handle.hitArea = new PIXI.Circle(0, 0, radius * 1.4)
  handle.on('pointerdown', event => { event.stopPropagation(); down(event) })
  return handle
}

function paint() {
  const { node, points } = editing
  for (const child of node.removeChildren()) child.destroy()
  const radius = 7 / canvas.stage.scale.x
  const line = node.addChild(new PIXI.Graphics())
  line.lineStyle(radius / 3, GOLD, 1).drawPolygon(points.flat())
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length]
    const middle = [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2]
    node.addChild(dot(middle, radius * 0.6, () => { points.splice(i + 1, 0, middle); drag(i + 1) }))
  })
  points.forEach((point, i) => node.addChild(dot(point, radius, event => {
    if (event.button !== 2 && !event.shiftKey) return drag(i)
    if (points.length <= 3) return ui.notifications.warn('A hotspot needs three points.')
    points.splice(i, 1)
    save()
  })))
}

// Follows the pointer until the button is let go.
function drag(index) {
  const session = editing
  session.dragging = true
  const move = event => {
    const { x, y } = canvas.canvasCoordinatesFromClient({ x: event.clientX, y: event.clientY })
    session.points[index] = [x, y]
    if (editing === session) paint()
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    session.dragging = false
    if (editing === session) save()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  paint()
}

async function save() {
  paint()
  try {
    await editing.drawing.update(shapeFrom(editing.points))
  } catch (error) {
    console.error('underfoot | outline not saved', error)
    ui.notifications.warn(`Underfoot: outline not saved: ${error.message}`)
  }
}

export function stopPoints() {
  if (!editing) return
  const { node, bar, keys } = editing
  editing = null
  window.removeEventListener('keydown', keys, true)
  bar.remove()
  if (!node.destroyed) node.destroy({ children: true })
}

export function editPoints(drawing) {
  stopPoints()
  canvas.hud.drawing?.close()
  // The drawing's own handles would be in the way.
  canvas.drawings.releaseAll()

  const node = canvas.interface.addChild(new PIXI.Container())
  node.zIndex = 900
  node.eventMode = 'passive'

  const bar = document.createElement('div')
  bar.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:100;display:flex;gap:1em;align-items:center;padding:.5em 1em;background:#111e;color:#eee;border:1px solid #fc5;border-radius:6px'
  const words = document.createElement('span')
  words.textContent = `${spotOf(drawing)?.name ?? 'Outline'}: drag a dot; drag a small dot to add; right-click to remove.`
  const done = document.createElement('button')
  done.type = 'button'
  done.textContent = 'Done (Esc)'
  done.style.width = 'auto'
  done.addEventListener('click', stopPoints)
  bar.append(words, done)
  document.body.append(bar)

  const keys = event => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopImmediatePropagation()
    stopPoints()
  }
  window.addEventListener('keydown', keys, true)

  editing = { drawing, points: outlineOf(drawing), node, bar, keys, dragging: false }
  paint()
}

if (typeof Hooks !== 'undefined') {
  Hooks.on('canvasTearDown', stopPoints)
  Hooks.on('canvasPan', () => { if (editing) paint() })
  Hooks.on('activateCanvasLayer', layer => { if (layer !== canvas.drawings) stopPoints() })
  Hooks.on('deleteDrawing', drawing => { if (drawing.id === editing?.drawing.id) stopPoints() })
  // A change made some other way, such as an undo, is picked up.
  Hooks.on('updateDrawing', drawing => {
    if (drawing.id !== editing?.drawing.id || editing.dragging) return
    editing.points = outlineOf(drawing)
    paint()
  })
}
