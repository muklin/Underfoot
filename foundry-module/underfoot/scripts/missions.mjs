// Missions in Foundry: the list at a Hotspot, and the Schedule window.
// The Missions are a world setting; joining, and offering to run foes, are marks on the Player's
// own user. Hidden means hidden on screen.

import { FLOORS, floorName, floorsOf, spotOf } from './hotspot-logic.mjs'
import { list, row } from './vote-logic.mjs'
import { finishRandom, makeRandomEncounter, startRandom } from './random.mjs'
import { addRandom, boardOf, finished, foePlayers, here, joined, move, pending, played, removeMission, saveMission, schedule } from './missions-logic.mjs'

const ID = 'underfoot'
const OWNER = 3

export const board = () => boardOf(game.settings.get(ID, 'missions'))
const save = value => game.settings.set(ID, 'missions', value)
export const people = () => game.users.map(u => ({
  id: u.id, name: u.name, isGM: u.isGM, commits: u.getFlag(ID, 'commits'), foes: u.getFlag(ID, 'foes'),
}))
const escape = text => foundry.utils.escapeHTML(String(text ?? ''))
const names = list => list.map(u => escape(u.name)).join(', ')

async function attempt(task) {
  try {
    await task()
    return true
  } catch (error) {
    ui.notifications.warn(error.message)
    return false
  }
}

// ---- Player actions: join or leave, offer or withdraw

export async function toggle(flag, key) {
  if (game.user.isGM) throw new Error('the GM does not join')
  if (game.user.getFlag(ID, flag)?.[key]) return game.user.unsetFlag(ID, `${flag}.${key}`)
  return game.user.setFlag(ID, flag, { [key]: game.time.serverTime })
}

// ---- GM actions

// The names of the hotspots on every scene, grouped by floor, and the Mission's own place even if
// it is gone.
export function placeOptions(scenes, chosen = '', lookup) {
  const floors = new Map()
  for (const scene of scenes) {
    const drawings = scene.drawings.contents
    floorsOf(drawings, lookup).forEach((floor, i) => {
      const name = spotOf(drawings[i])?.name
      if (name && !floors.get(name)) floors.set(name, floor)
    })
  }
  if (chosen && !floors.has(chosen)) floors.set(chosen, '')
  const option = name => `<option value="${escape(name)}" ${name === chosen ? 'selected' : ''}>${escape(name || '(no place)')}</option>`
  const groups = [...FLOORS, ''].map(floor => {
    const names = [...floors.keys()].filter(name => floors.get(name) === floor).sort((a, b) => a.localeCompare(b))
    return names.length ? `<optgroup label="${floorName(floor)}">${names.map(option).join('')}</optgroup>` : ''
  })
  return option('') + groups.join('')
}

async function editMission(mission, place = '') {
  const row = (label, field) => `<div class="form-group"><label>${label}</label><div class="form-fields">${field}</div></div>`
  const data = await foundry.applications.api.DialogV2.input({
    window: { title: mission ? 'Change Mission' : 'New Mission' },
    position: { width: 520 },
    content: row('Title', `<input type="text" name="title" value="${escape(mission?.title)}" autofocus>`)
      + row('A few lines', `<textarea name="text" rows="4">${escape(mission?.text)}</textarea>`)
      + row('Place (Hotspot)', `<select name="place">${placeOptions(game.scenes.contents, mission?.place ?? place, { resolve: uuid => fromUuidSync(uuid), journals: game.journal.contents })}</select>`)
      + row('Players needed', `<input type="number" name="players" min="1" value="${mission?.players ?? 2}">`)
      + row('Encounters, one per line', `<textarea name="encounters" rows="5">${escape(mission?.encounters.map(e => e.title).join('\n'))}</textarea>`)
      + '<p>Players see one Encounter title at a time: the next.</p>'
      + row('Shown to Players', `<input type="checkbox" name="shown" ${mission?.shown ?? true ? 'checked' : ''}>`),
    ok: { label: 'Save' },
  })
  if (data) await attempt(() => save(saveMission(board(), { ...data, id: mission?.id })))
}

// Lets a Player move and use the selected tokens, or takes that back.
async function handOver(userId, level) {
  const tokens = canvas.tokens.controlled.filter(token => token.actor && token.actor.type !== 'character')
  if (!tokens.length) throw new Error('select the foe tokens first')
  for (const token of tokens) await token.actor.update({ [`ownership.${userId}`]: level })
  ui.notifications.info(`${tokens.length} foes ${level ? 'given to' : 'taken back from'} ${game.users.get(userId).name}.`)
}

// ---- What each window shows

const button = (action, id, label) => `<button type="button" data-action="${action}" data-id="${id}" style="width:auto;white-space:nowrap">${label}</button>`

export function boardHtml(book, users, place, me) {
  const rows = here(book, place, me.isGM).map(m => {
    const playing = joined(m, users)
    const short = m.players - playing.length
    const state = finished(m) ? 'Played' : `${playing.length} of ${m.players} joined${playing.length ? `: ${names(playing)}` : ''}${short > 0 ? '' : ' (ready)'}`
    const mine = playing.some(u => u.id === me.id)
    const actions = me.isGM
      ? button('edit', m.id, 'Change') + button('remove', m.id, 'Delete')
      : button('join', m.id, mine ? 'Leave' : 'Join')
    return row(`<b>${escape(m.title)}</b>${me.isGM && !m.shown ? ' <i>(not shown)</i>' : ''} ${escape(m.text).replace(/\n/g, '<br>')}
      <br><small>${state}</small>`, actions)
  })
  return `${rows.length ? list(rows) : '<p>No Missions here.</p>'}
    ${me.isGM ? '<div style="display:flex;gap:.5em"><button type="button" data-action="add" style="width:auto">New Mission here</button><button type="button" data-action="random" style="width:auto">New Random Encounter</button></div>' : ''}`
}

export function scheduleHtml(book, users, me) {
  const lines = schedule(book, users)
  const made = lines.map((line, at) => {
    const foes = foePlayers(line, users)
    const mine = line.joined.some(u => u.id === me.id)
    const offered = foes.some(u => u.id === me.id)
    let actions
    if (line.random) {
      actions = me.isGM
        ? button('map', line.scene, 'Open map') + button('played', line.id, 'Played')
          + foes.map(u => button('give', u.id, `Give selected foes to ${escape(u.name)}`) + button('take', u.id, `Take back from ${escape(u.name)}`)).join('')
        : button('foes', line.id, offered ? 'Withdraw: run the foes' : 'Offer to run the foes')
    } else if (me.isGM) {
      actions = button('up', line.id, '▲') + button('down', line.id, '▼') + button('played', line.id, 'Played')
        + button('edit', line.mission.id, 'Change')
        + foes.map(u => button('give', u.id, `Give selected foes to ${escape(u.name)}`) + button('take', u.id, `Take back from ${escape(u.name)}`)).join('')
    } else {
      actions = button('join', line.mission.id, mine ? 'Leave Mission' : 'Join Mission')
        + (mine ? '' : button('foes', line.id, offered ? 'Withdraw: run the foes' : 'Offer to run the foes'))
    }
    const where = line.random ? line.place : line.title === line.mission.title ? '' : line.mission.title
    const state = line.random ? 'Now' : `${line.short ? `Needs ${line.short} more` : 'Ready'}. Playing: ${names(line.joined)}`
    return row(`<b>${pending(line) ? '' : `${at + 1}. `}${escape(line.title)}</b>${where ? ` <small>(${escape(where)})</small>` : ''}
      <br><small>${state}${foes.length ? `. Foes: ${names(foes)}` : ''}</small>`, actions, line.random && me.isGM ? `data-random="${line.id}"` : '')
  })
  // The GM also reaches Missions nobody has joined.
  const idle = me.isGM ? book.missions.filter(m => !lines.some(line => line.mission?.id === m.id)) : []
  const part = (heading, waiting) => {
    const rows = made.filter((_, at) => pending(lines[at]) === waiting)
    return `<h4>${heading}</h4>${rows.length ? list(rows) : '<p><small>none</small></p>'}`
  }
  return `${part('Confirmed', false)}${part('Pending', true)}
    ${idle.length ? `<h4>Not scheduled</h4>${list(idle.map(m => row(`<b>${escape(m.title)}</b><br><small>${escape(m.place)}${finished(m) ? ', played' : ''}</small>`,
      button('edit', m.id, 'Change') + button('remove', m.id, 'Delete'))))}` : ''}
    ${me.isGM ? '<button type="button" data-action="add">New Mission</button>' : ''}`
}

// ---- The windows: the Schedule, and one for the place last clicked

let Window
const shown = {}

// Starts a random Encounter by its id.
export function begin(id) {
  const entry = board().random.find(r => r.id === id)
  return attempt(async () => entry && startRandom(entry))
}
const EDGE = 12

// Bottom left, clear of the tool buttons: out of the way of the journal opened with it.
function toCorner(app) {
  const tools = document.querySelector('#scene-controls')?.getBoundingClientRect().right ?? 0
  app.setPosition({ left: tools + EDGE, top: Math.max(0, window.innerHeight - app.element.offsetHeight - EDGE) })
}

function define() {
  const { ApplicationV2 } = foundry.applications.api
  const missionOf = target => board().missions.find(m => m.id === target.dataset.id)
  Window = class extends ApplicationV2 {
    static DEFAULT_OPTIONS = {
      window: { icon: 'fa-solid fa-calendar-days', resizable: true },
      position: { width: 520, height: 'auto' },
      actions: {
        join(event, target) { return attempt(() => toggle('commits', target.dataset.id)) },
        foes(event, target) { return attempt(() => toggle('foes', target.dataset.id)) },
        add() { return editMission(undefined, this.place ?? '') },
        random() {
          const place = this.place
          return attempt(async () => {
            const entry = await makeRandomEncounter(place)
            if (entry) await save(addRandom(board(), entry))
          })
        },
        map(event, target) { return attempt(async () => game.scenes.get(target.dataset.id)?.view()) },
        edit(event, target) { return editMission(missionOf(target)) },
        async remove(event, target) {
          const mission = missionOf(target)
          const yes = mission && await foundry.applications.api.DialogV2.confirm({
            window: { title: 'Delete Mission' }, content: `<p>Delete ${escape(mission.title)}?</p>`,
          })
          if (yes) await attempt(() => save(removeMission(board(), mission.id)))
        },
        up(event, target) { return attempt(() => save(move(board(), people(), target.dataset.id, -1))) },
        down(event, target) { return attempt(() => save(move(board(), people(), target.dataset.id, 1))) },
        played(event, target) { return attempt(() => save(played(board(), people(), target.dataset.id))) },
        give(event, target) { return attempt(() => handOver(target.dataset.id, OWNER)) },
        take(event, target) { return attempt(() => handOver(target.dataset.id, 0)) },
      },
    }

    constructor(place) {
      super({ id: place === null ? 'underfoot-schedule' : 'underfoot-missions' })
      this.place = place
    }

    get title() { return this.place === null ? 'Schedule' : `Missions: ${this.place}` }

    async _renderHTML() {
      const box = document.createElement('div')
      const body = this.place === null
        ? scheduleHtml(board(), people(), game.user)
        : boardHtml(board(), people(), this.place, game.user)
      // Solid enough to read over the map.
      box.innerHTML = `<div style="max-height:70vh;overflow-y:auto;background:rgba(12,11,17,.94);color:#eee;padding:.6em .8em;border-radius:6px">${body}</div>`
      return box
    }

    _replaceHTML(result, content) {
      content.replaceChildren(result)
    }

    _onRender() {
      // Double-click a random Encounter to start it.
      for (const line of this.element.querySelectorAll('[data-random]')) {
        line.addEventListener('dblclick', () => begin(line.dataset.random))
      }
      // Foundry keeps the first title; the place can change.
      const bar = this.element.querySelector('.window-title')
      if (bar) bar.textContent = this.title
      // A list that grows stays on screen.
      const lowest = window.innerHeight - this.element.offsetHeight - EDGE
      if (this.place !== null && this.position.top > lowest) this.setPosition({ top: Math.max(0, lowest) })
    }
  }
}

function show(key, place) {
  if (!Window) define()
  shown[key] ??= new Window(place)
  shown[key].place = place
  return attempt(async () => {
    const opening = !shown[key].rendered
    await shown[key].render({ force: true })
    if (opening && place !== null && game.user.isGM) toCorner(shown[key])
    // In front of a journal opened by the same click.
    shown[key].bringToFront?.()
  })
}

export const openSchedule = () => show('schedule', null)
export const openMissions = place => show('missions', place)
export const missionsAt = place => here(board(), place, game.user.isGM).length
// For a hotspot that opens something else: the list too. A Player gets it only if there are
// Missions there; the GM always, to add one.
export const openMissionsBeside = place => game.user.isGM || missionsAt(place) ? openMissions(place) : null

const refresh = () => {
  for (const window of Object.values(shown)) if (window.rendered) window.render()
  Hooks.callAll('underfoot.missions')
}

if (typeof Hooks !== 'undefined') {
  Hooks.once('init', () => {
    game.settings.register(ID, 'missions', { scope: 'world', config: false, type: Object, default: {}, onChange: refresh })
  })
  Hooks.once('ready', () => {
    Object.assign(game.modules.get(ID).api ??= {}, { schedule: openSchedule, missions: openMissions })
  })
  Hooks.on('updateUser', refresh)
  // When the combat of a random Encounter ends: rewards, then the Encounter leaves the Schedule.
  Hooks.on('deleteCombat', combat => {
    const id = combat.getFlag(ID, 'random')
    const entry = id && board().random.find(r => r.id === id)
    if (!entry || game.users.activeGM?.id !== game.user.id) return
    attempt(async () => { if (await finishRandom(entry)) await save(played(board(), people(), entry.id)) })
  })
  Hooks.on('getSceneControlButtons', controls => {
    const tools = controls.tokens?.tools
    if (!tools) return
    tools.underfootSchedule = {
      name: 'underfootSchedule', title: 'Schedule', icon: 'fa-solid fa-calendar-days',
      button: true, visible: true, order: Object.keys(tools).length, onChange: () => openSchedule(),
    }
  })
}
