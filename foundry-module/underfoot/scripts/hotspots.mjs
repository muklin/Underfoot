// Hotspots: clickable areas of a picture, on any scene. The GM traces one with a Drawing tool and
// marks it from the Drawing's right-click menu. It glows and shows its name on hover, and a click
// opens a journal, a scene or a macro. Hidden means hidden on screen.

import { missionsAt, openMissions, openMissionsBeside } from './missions.mjs'
import { editPoints } from './points.mjs'
import { FLAG, GOLD, ID, MISSIONS, areaOf, follow, marked, share, shows, shutToPlayers, spotOf } from './hotspot-logic.mjs'

// Above tokens and drawings, below map pins.
const Z = 750
// Layers on which hotspots answer the pointer. On the others the GM is editing.
const LIVE = ['tokens', 'notes']

let root = null

const warn = text => ui.notifications.warn(text)

function trace(graphics, area) {
  if (area.kind === 'polygon') graphics.drawPolygon(area.points)
  else if (area.kind === 'circle') graphics.drawCircle(0, 0, area.radius)
  else if (area.kind === 'ellipse') graphics.drawEllipse(area.width / 2, area.height / 2, area.width / 2, area.height / 2)
  else graphics.drawRect(0, 0, area.width, area.height)
  return graphics
}

function hitAreaOf(area) {
  if (area.kind === 'polygon') return new PIXI.Polygon(area.points)
  if (area.kind === 'circle') return new PIXI.Circle(0, 0, area.radius)
  if (area.kind === 'ellipse') return new PIXI.Ellipse(area.width / 2, area.height / 2, area.width / 2, area.height / 2)
  return new PIXI.Rectangle(0, 0, area.width, area.height)
}

// The glow: the traced outline, or the cut-out picture lifted over its area.
async function glowFor(spot, area, colour) {
  const glow = new PIXI.Container()
  const blur = new PIXI.BlurFilter(10, 4)
  blur.padding = 30
  const texture = spot.picture ? await foundry.canvas.loadTexture(spot.picture) : null
  if (texture) {
    const place = sprite => {
      sprite.anchor.set(0.5)
      sprite.position.set(area.left + area.width / 2, area.top + area.height / 2)
      sprite.width = area.width * 1.04
      sprite.height = area.height * 1.04
      return glow.addChild(sprite)
    }
    const halo = place(new PIXI.Sprite(texture))
    halo.tint = colour
    halo.filters = [blur]
    place(new PIXI.Sprite(texture))
  } else {
    const halo = glow.addChild(new PIXI.Graphics())
    trace(halo.lineStyle(14, colour, 1), area)
    halo.filters = [blur]
    const edge = glow.addChild(new PIXI.Graphics())
    trace(edge.lineStyle(3, colour, 0.9).beginFill(colour, 0.12), area).endFill()
  }
  return glow
}

async function build(drawing) {
  const spot = spotOf(drawing)
  const area = areaOf(drawing)
  const unrevealed = !spot.revealed
  // The GM sees an unrevealed hotspot in grey.
  const colour = new PIXI.Color(unrevealed ? '#bbbbbb' : spot.colour || GOLD).toNumber()
  const { width, height } = drawing.shape

  const node = new PIXI.Container()
  const body = node.addChild(new PIXI.Container())
  body.position.set(drawing.x + (width ?? 0) / 2, drawing.y + (height ?? 0) / 2)
  body.pivot.set((width ?? 0) / 2, (height ?? 0) / 2)
  body.angle = drawing.rotation
  body.hitArea = hitAreaOf(area)
  body.eventMode = 'static'
  body.cursor = 'pointer'

  const glow = body.addChild(await glowFor(spot, area, colour))
  glow.visible = false
  glow.eventMode = 'none'

  const text = [spot.name, unrevealed ? '(not revealed)' : ''].filter(Boolean).join(' ')
  const style = CONFIG.canvasTextStyle.clone()
  style.fontSize = 28
  style.strokeThickness = 5
  const label = node.addChild(new foundry.canvas.containers.PreciseText(text, style))
  label.anchor.set(0.5, 1)
  label.visible = false
  label.eventMode = 'none'

  // Pointer events over a window on top of the canvas are not for us.
  const elsewhere = event => event.nativeEvent && event.nativeEvent.target.id !== canvas.app.view.id
  body.on('pointerover', event => {
    if (elsewhere(event)) return
    // The hover name counts the Missions here, as they stand now.
    const count = missionsAt(spot.name)
    label.text = count ? `${text} : ${count}` : text
    const { left, top, width: wide, height: high } = area
    const corners = [[left, top], [left + wide, top], [left, top + high], [left + wide, top + high]]
      .map(([x, y]) => node.toLocal({ x, y }, body))
    const xs = corners.map(c => c.x)
    label.position.set((Math.min(...xs) + Math.max(...xs)) / 2, Math.min(...corners.map(c => c.y)))
    label.scale.set(1 / canvas.stage.scale.x)
    glow.visible = true
    label.visible = Boolean(text)
    if (spot.sound) foundry.audio.AudioHelper.play({ src: spot.sound, volume: 0.5 }, false)
  })
  body.on('pointerout', () => { glow.visible = label.visible = false })
  body.on('pointerdown', event => { if (event.button === 0) event.stopPropagation() })
  body.on('pointertap', event => {
    if (event.button !== 0 || elsewhere(event)) return
    Hooks.callAll('underfoot.hotspot', drawing, spot)
    follow(spot, { user: game.user, resolve: uuid => fromUuid(uuid), warn, board: openMissions })
      // After the journal, so the list of Missions lies on top.
      .then(() => spot.link !== MISSIONS && openMissionsBeside(spot.name))
      .catch(error => { console.error('underfoot | hotspot failed', error); warn(`Underfoot: ${error.message}`) })
  })
  return node
}

function clear() {
  if (root && !root.destroyed) root.destroy({ children: true })
  root = null
}

function live() {
  if (!root || root.destroyed) return
  root.interactiveChildren = LIVE.includes(canvas.activeLayer?.options.name)
}

// Redraws every hotspot on the viewed scene.
let turn = 0
async function redraw() {
  const mine = ++turn
  if (!canvas.ready) return
  const spots = canvas.scene.drawings.filter(drawing =>
    shows(spotOf(drawing), game.user) && drawing.includedInLevel(canvas.level))
  const nodes = []
  for (const drawing of spots) {
    try { nodes.push(await build(drawing)) }
    catch (error) { console.error(`underfoot | hotspot "${spotOf(drawing).name}" not drawn`, error) }
  }
  // A later redraw wins.
  if (mine !== turn) return nodes.forEach(node => node.destroy({ children: true }))
  clear()
  root = new PIXI.Container()
  root.zIndex = Z
  root.eventMode = 'passive'
  if (nodes.length) root.addChild(...nodes)
  canvas.interface.addChild(root)
  live()
}

// A hotspot's traced outline is for editing: with other tools the GM sees what Players see.
function veil(placeable) {
  if (placeable?.shape) placeable.shape.renderable = !spotOf(placeable.document) || canvas.drawings.active
}
const veilAll = () => canvas.drawings?.placeables.forEach(veil)

// Revealing a hotspot shares its journal or page. A scene or macro the GM shares by hand.
async function checkShared(spot) {
  if (!spot.revealed || !spot.link || spot.link === MISSIONS) return
  const target = await fromUuid(spot.link)
  if (!target) return
  if (await share(target)) ui.notifications.info(`"${target.name}" is now shared with Players.`)
  if (shutToPlayers(target, game.users.contents)) {
    warn(`Hotspot "${spot.name}" is revealed, but Players cannot open "${target.name}" yet. Share it with Configure Ownership.`)
  }
}

function linkOptions(chosen) {
  const escape = foundry.utils.escapeHTML
  const option = (value, name) => `<option value="${value}" ${value === chosen ? 'selected' : ''}>${escape(name)}</option>`
  const group = (label, list) => list.length ? `<optgroup label="${label}">${list.join('')}</optgroup>` : ''
  const journals = game.journal.contents.flatMap(entry => [
    option(entry.uuid, entry.name),
    ...entry.pages.contents.map(page => option(page.uuid, `${entry.name} › ${page.name}`)),
  ])
  const listed = [
    option('', 'Nothing'),
    option(MISSIONS, 'Missions here'),
    group('Journals', journals),
    group('Scenes', game.scenes.contents.map(scene => option(scene.uuid, scene.name))),
    group('Macros', game.macros.contents.map(macro => option(macro.uuid, macro.name))),
  ].join('')
  // A link set some other way is kept.
  return chosen && !listed.includes(`value="${chosen}"`) ? listed + option(chosen, chosen) : listed
}

async function edit(drawing) {
  const spot = spotOf(drawing) ?? { name: drawing.text ?? '', link: '', colour: GOLD, revealed: false }
  const value = text => foundry.utils.escapeHTML(text ?? '')
  const row = (label, field) => `<div class="form-group"><label>${label}</label><div class="form-fields">${field}</div></div>`
  const content = [
    row('Name', `<input type="text" name="name" value="${value(spot.name)}">`),
    row('Click opens', `<select name="link">${linkOptions(spot.link)}</select>`),
    row('Glow colour', `<input type="color" name="colour" value="${value(spot.colour || GOLD)}">`),
    row('Cut-out picture', `<file-picker name="picture" type="image" value="${value(spot.picture)}"></file-picker>`),
    row('Hover sound', `<file-picker name="sound" type="audio" value="${value(spot.sound)}"></file-picker>`),
    row('Revealed to Players', `<input type="checkbox" name="revealed" ${spot.revealed ? 'checked' : ''}>`),
  ].join('')
  const read = (_event, button) => new foundry.applications.ux.FormDataExtended(button.form).object
  const buttons = [{ action: 'save', label: 'Save', icon: 'fa-solid fa-check', default: true, callback: read }]
  if (spotOf(drawing)) buttons.push({ action: 'remove', label: 'Remove hotspot', icon: 'fa-solid fa-trash' })
  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: 'Underfoot hotspot' }, position: { width: 520 }, content, buttons,
  })
  if (!result) return
  if (result === 'remove') return drawing.unsetFlag(ID, FLAG)
  await drawing.update(marked(result))
  await checkShared(spotOf(drawing))
}

async function toggle(drawing) {
  const revealed = !spotOf(drawing).revealed
  await drawing.update({ [`flags.${ID}.${FLAG}.revealed`]: revealed })
  ui.notifications.info(`Hotspot "${spotOf(drawing).name}" ${revealed ? 'revealed to' : 'hidden from'} Players.`)
  await checkShared(spotOf(drawing))
}

function addButtons(hud, element) {
  if (!game.user.isGM) return
  const drawing = hud.document
  const column = element.querySelector('.col.right')
  if (!column) return
  const button = (icon, tip, run) => {
    const made = document.createElement('button')
    made.type = 'button'
    made.className = 'control-icon'
    made.dataset.tooltip = tip
    made.ariaLabel = tip
    made.innerHTML = `<i class="fa-solid ${icon}" inert></i>`
    made.addEventListener('click', event => {
      event.preventDefault()
      run(drawing).catch(error => { console.error('underfoot | hotspot not saved', error); warn(`Underfoot: ${error.message}`) })
    })
    column.append(made)
  }
  button('fa-hand-pointer', 'Underfoot hotspot', edit)
  const spot = spotOf(drawing)
  if (spot && drawing.shape.type === 'p') button('fa-draw-polygon', 'Edit points', async doc => editPoints(doc))
  if (spot) button(spot.revealed ? 'fa-lightbulb' : 'fa-moon', spot.revealed ? 'Hotspot revealed: hide it' : 'Reveal hotspot to Players', async doc => {
    await toggle(doc)
    hud.render()
  })
}

if (typeof Hooks !== 'undefined') {
  Hooks.on('canvasReady', () => redraw())
  Hooks.on('canvasTearDown', () => { turn++; clear() })
  for (const hook of ['createDrawing', 'updateDrawing', 'deleteDrawing']) {
    Hooks.on(hook, drawing => { if (drawing.parent === canvas.scene) redraw() })
  }
  Hooks.on('activateCanvasLayer', () => { live(); veilAll() })
  Hooks.on('drawDrawing', veil)
  Hooks.on('refreshDrawing', veil)
  Hooks.on('canvasReady', veilAll)
  Hooks.on('renderDrawingHUD', addButtons)
}
