// Missions in Foundry: the list at a Hotspot, and the Schedule shown on the Home scene.
// The Missions are a world setting; joining, and offering to run foes, are marks on the Player's
// own user. Hidden means hidden on screen.

import { list, row } from './vote-logic.mjs'
import { boardOf, finished, foePlayers, here, joined, move, played, removeMission, saveMission, schedule } from './missions-logic.mjs'

const ID = 'underfoot'
const OWNER = 3

const board = () => boardOf(game.settings.get(ID, 'missions'))
const save = value => game.settings.set(ID, 'missions', value)
const people = () => game.users.map(u => ({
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

async function editMission(mission, place = '') {
  const row = (label, field) => `<div class="form-group"><label>${label}</label><div class="form-fields">${field}</div></div>`
  const data = await foundry.applications.api.DialogV2.input({
    window: { title: mission ? 'Change Mission' : 'New Mission' },
    position: { width: 520 },
    content: row('Title', `<input type="text" name="title" value="${escape(mission?.title)}" autofocus>`)
      + row('A few lines', `<textarea name="text" rows="4">${escape(mission?.text)}</textarea>`)
      + row('Place (Hotspot name)', `<input type="text" name="place" value="${escape(mission?.place ?? place)}">`)
      + row('Players needed', `<input type="number" name="players" min="1" value="${mission?.players ?? 2}">`)
      + row('Encounters, one per line', `<textarea name="encounters" rows="5">${escape(mission?.encounters.map(e => e.title).join('\n'))}</textarea>`)
      + '<p>Players read the Encounter titles.</p>'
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

const button = (action, id, label, extra = '') => `<button type="button" data-action="${action}" data-id="${id}" ${extra}>${label}</button>`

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
    ${me.isGM ? '<button type="button" data-action="add">New Mission here</button>' : ''}`
}

export function scheduleHtml(book, users, me) {
  const lines = schedule(book, users)
  const rows = lines.map((line, at) => {
    const foes = foePlayers(line, users)
    const mine = line.joined.some(u => u.id === me.id)
    const offered = foes.some(u => u.id === me.id)
    let actions
    if (me.isGM) {
      actions = button('up', line.id, '▲') + button('down', line.id, '▼') + button('played', line.id, 'Played')
        + button('edit', line.mission.id, 'Change')
        + foes.map(u => button('give', u.id, `Give selected foes to ${escape(u.name)}`) + button('take', u.id, `Take back from ${escape(u.name)}`)).join('')
    } else {
      actions = button('join', line.mission.id, mine ? 'Leave Mission' : 'Join Mission')
        + (mine ? '' : button('foes', line.id, offered ? 'Withdraw: run the foes' : 'Offer to run the foes'))
    }
    return row(`<b>${at + 1}. ${escape(line.title)}</b>${line.title === line.mission.title ? '' : ` <small>(${escape(line.mission.title)})</small>`}
      <br><small>${line.short ? `Needs ${line.short} more` : 'Ready'}. Playing: ${names(line.joined)}${foes.length ? `. Foes: ${names(foes)}` : ''}</small>`, actions)
  })
  // The GM also reaches Missions nobody has joined.
  const idle = me.isGM ? book.missions.filter(m => !lines.some(line => line.mission.id === m.id)) : []
  return `${rows.length ? list(rows) : '<p>Nothing scheduled.</p>'}
    ${idle.length ? `<h4>Not scheduled</h4><ul class="plain">${idle.map(m => `<li>${escape(m.title)} <small>${escape(m.place)}${finished(m) ? ', played' : ''}</small> ${button('edit', m.id, 'Change')}${button('remove', m.id, 'Delete')}</li>`).join('')}</ul>` : ''}
    ${me.isGM ? '<button type="button" data-action="add">New Mission</button>' : ''}`
}

// ---- The windows: the Schedule, and one for the place last clicked

let Window
const shown = {}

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
        played(event, target) { return attempt(() => save(played(board(), target.dataset.id))) },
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
      box.innerHTML = `<div style="max-height:70vh;overflow-y:auto">${body}</div>`
      return box
    }

    _replaceHTML(result, content) {
      content.replaceChildren(result)
    }
  }
}

function show(key, place) {
  if (!Window) define()
  shown[key] ??= new Window(place)
  shown[key].place = place
  return attempt(() => shown[key].render({ force: true }))
}

export const openSchedule = () => show('schedule', null)
export const openMissions = place => show('missions', place)

const refresh = () => { for (const window of Object.values(shown)) if (window.rendered) window.render() }

if (typeof Hooks !== 'undefined') {
  Hooks.once('init', () => {
    game.settings.register(ID, 'missions', { scope: 'world', config: false, type: Object, default: {}, onChange: refresh })
  })
  Hooks.once('ready', () => {
    Object.assign(game.modules.get(ID).api ??= {}, { schedule: openSchedule, missions: openMissions })
  })
  Hooks.on('updateUser', refresh)
  // The Schedule shows with the Home scene, and leaves with it.
  Hooks.on('canvasReady', () => {
    if (canvas.scene.getFlag(ID, 'home')) openSchedule()
    else if (shown.schedule?.rendered) shown.schedule.close()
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
