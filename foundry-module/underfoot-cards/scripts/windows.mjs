// The two windows: card manager and Pick a Pair.

import { ID } from './store.mjs'
import { PLACE_NAMES, can, cardTitle, escape, fold, isModifier, placeOf, roomName, twinText, unlocked } from './table.mjs'
import { makeBoons, partyLevel, request, rightsOf, setup, table } from './module.mjs'

const options = (entries, chosen = '') => entries
  .map(([value, label]) => `<option value="${escape(value)}"${value === chosen ? ' selected' : ''}>${escape(label)}</option>`)
  .join('')
const players = () => game.users.filter(u => !u.isGM)
const placeName = place => PLACE_NAMES[place]
  ?? `Hand: ${game.users.get(place.slice(5))?.name ?? 'unknown'}`

// Shows an error to the person, and says whether the task worked.
async function attempt(task) {
  try {
    await task()
    return true
  } catch (error) {
    ui.notifications.warn(error.message)
    return false
  }
}

// Plays a Boon from the Player's own hand, and says where it went.
async function play(key) {
  let done
  if (!await attempt(async () => { done = await request('play', { key }) })) return
  ui.notifications.info(done?.item ? 'Played. The item is in your inventory.' : 'Played.')
}

let Manager, Picker, Hand, manager, picker, hand

function define() {
  if (Manager) return
  const { ApplicationV2, DialogV2 } = foundry.applications.api

  class Base extends ApplicationV2 {
    async _renderHTML() {
      const box = document.createElement('div')
      box.innerHTML = await this.html(await table())
      return box
    }

    _replaceHTML(result, content) {
      content.replaceChildren(result)
    }

    _onRender() {
      for (const input of this.element.querySelectorAll('[data-keep]')) {
        input.addEventListener('input', () => {
          this.kept[input.dataset.keep] = input.type === 'checkbox' ? input.checked : input.value
          this.refresh()
        })
      }
      this.refresh()
    }

    kept = {}
    refresh() {}
    value(name) { return this.element.querySelector(`[name="${name}"]`)?.value ?? '' }
  }

  Manager = class extends Base {
    static DEFAULT_OPTIONS = {
      id: `${ID}-manager`,
      classes: [ID],
      window: { title: 'Underfoot cards', resizable: true },
      position: { width: 640, height: 700 },
      actions: {
        showTab(event, target) { this.tab = target.dataset.tab; this.render() },
        move: Manager_move,
        draw() {
          return attempt(() => request('draw', {
            room: this.kept.drawRoom ?? '', showAll: Boolean(this.kept.showAll),
          }))
        },
        undo() { return attempt(() => request('undo')) },
        boons() { return attempt(makeBoons) },
        start() {
          return attempt(() => request('start', {
            seed: this.value('seed').trim(), players: Number(this.value('players')),
          }))
        },
        enter() { return attempt(() => request('enter', { room: this.kept.enterRoom })) },
        encounter() {
          return attempt(() => request('encounter', { room: this.kept.enterRoom, showAll: Boolean(this.kept.showAll) }))
        },
        award(event, target) {
          const { key } = target.dataset
          return attempt(() => request('award', { key, userId: this.value(`winner-${key}`) }))
        },
        // Lets one Player, or everyone, add another Pair.
        reset(event, target) {
          const { id } = target.dataset
          return attempt(() => request('reset', id === 'all' ? { all: true } : { userId: id }))
        },
        async setup() {
          const answer = await DialogV2.wait({
            window: { title: 'Set up or update cards' },
            content: '<p>Where do cards that are new go?</p>',
            buttons: [
              { action: 'deck', label: 'Into the Deck' },
              { action: 'reserve', label: 'Into the reserve' },
            ],
            rejectClose: false,
          })
          if (!answer) return
          await attempt(async () => ui.notifications.info(`${await setup(answer)} new cards`))
        },
      },
    }

    tab = 'deck'

    async html(current) {
      const rights = rightsOf(game.user)
      const rooms = [...current.rooms.keys()].map(key => [key, roomName(key)])
      const cards = [...current.cards.values()].sort((a, b) => a.name.localeCompare(b.name))
      const inPlace = place => cards.filter(c => placeOf(current, c.key) === place)
      const inHand = cards.filter(c => placeOf(current, c.key).startsWith('hand:'))

      // The stack's contents, who added which Pair and the history are the Gamemaster's.
      const tabs = [
        ['reserve', 'Reserve', inPlace('reserve').length],
        ['deck', 'Deck', inPlace('deck').length],
        ['stack', 'Encounter stack', inPlace('stack').length],
        ['discard', 'Discard', inPlace('discard').length],
        ['hand', '<i class="fa-solid fa-hand" inert></i> Hand', inHand.length],
        ...(rights.isGM ? [['table', 'Table', '']] : []),
      ]
      if (!tabs.some(([key]) => key === this.tab)) this.tab = 'deck'
      const nav = tabs.map(([key, label, count]) =>
        `<button type="button" data-action="showTab" data-tab="${key}" class="${key === this.tab ? 'on' : ''}">${label} ${count}</button>`)

      const drawBar = can('draw', rights) ? `<div class="bar">
        <select data-keep="drawRoom">${options([['', 'Any Room'], ...rooms], this.kept.drawRoom)}</select>
        <label><input type="checkbox" data-keep="showAll"${this.kept.showAll ? ' checked' : ''}> show everyone</label>
        <button type="button" data-action="draw">Draw</button>
      </div>` : ''

      let body
      if (this.tab === 'table') body = this.setupPanel(current)
      else if (this.tab === 'stack' && !rights.isGM) body = '<p>Hidden. Add cards from the Deck.</p>'
      else body = this.list(current, this.tab === 'hand' ? inHand : inPlace(this.tab), rights, rooms)

      return `<nav class="bar">${nav.join('')}</nav>${drawBar}${body}`
    }

    list(current, cards, rights, rooms) {
      if (!can('move', rights)) return '<p>You may not move cards.</p>'
      const targets = [
        ['stack', 'Encounter stack'], ['stack-top', 'Top of Encounter stack'], ['deck', 'Deck'],
        ['discard', 'Discard'], ['reserve', 'Reserve'],
        ...players().map(u => [`hand:${u.id}`, `Hand: ${u.name}`]),
      ]
      const rows = cards.map(card => {
        const tags = card.rooms.some(r => r === 'any') ? 'any'
          : card.rooms.map(r => current.rooms.has(r) ? roomName(r) : r).join(', ')
        // Which Rooms the card fits, for the filter.
        const fits = [...current.rooms].filter(([key, roomTags]) =>
          card.rooms.some(r => r === 'any' || r === key || roomTags.includes(r))).map(([key]) => key)
        const place = this.tab === 'hand' ?` · ${placeName(placeOf(current, card.key))}` : ''
        const twin = twinText(card) ? ` · ${twinText(card)}` : ''
        return `<li data-name="${escape(fold(cardTitle(card)))}" data-side="${card.side}" data-rooms="${fits.join(' ')}">
          <label><input type="checkbox" value="${escape(card.key)}">
          <b>${escape(cardTitle(card))}</b> <em class="${card.side}">${card.side === 'boon' ? 'Boon' : isModifier(card) ? 'Threat modifier' : 'Threat'}</em>
          <small>${escape(tags)}${escape(twin)}${escape(place)}</small><span>${escape(card.text)}</span></label></li>`
      })
      return `<div class="bar">
          <input type="search" data-keep="search" placeholder="Name" value="${escape(this.kept.search ?? '')}">
          <select data-keep="side">${options([['', 'Boon and Threat'], ['boon', 'Boon'], ['threat', 'Threat']], this.kept.side)}</select>
          <select data-keep="room">${options([['', 'Any Room'], ...rooms], this.kept.room)}</select>
        </div>
        <ul class="cards">${rows.join('')}</ul>
        <div class="bar">
          <select data-keep="target">${options(targets, this.kept.target ?? 'stack')}</select>
          <button type="button" data-action="move">Move chosen cards</button>
        </div>`
    }

    // Who has a Pair in play, with a button to let them add another.
    pairsInPlay(current) {
      const name = key => escape(current.cards.has(key) ? cardTitle(current.cards.get(key)) : key)
      const rows = players().map(user => {
        const pair = current.state.pairs[user.id]
        return `<li><b>${escape(user.name)}</b> <small>${pair ? `${name(pair.boon)} + ${name(pair.threat)}` : 'may add a Pair'}</small>
          ${pair ? `<button type="button" data-action="reset" data-id="${user.id}">Let them add another</button>` : ''}</li>`
      })
      const any = Object.keys(current.state.pairs).length > 1
      return `<h4>Pairs in play</h4><ul class="cards">${rows.join('')}</ul>
        ${any ? '<div class="bar"><button type="button" data-action="reset" data-id="all">Let everyone add another</button></div>' : ''}`
    }

    // The Boons of the last Encounter, for the Gamemaster to hand out once it is defeated.
    winnings(current) {
      const won = (current.state.won ?? [])
        .filter(key => current.cards.has(key) && placeOf(current, key) === 'discard')
      if (!won.length) return ''
      const everyone = players().map(user => [user.id, user.name])
      const choices = everyone.length === 1 ? everyone : [['', 'Player'], ...everyone]
      const rows = won.map(key => `<li><b>${escape(cardTitle(current.cards.get(key)))}</b>
        <div class="bar"><select name="winner-${escape(key)}" data-keep="winner-${escape(key)}">${options(choices, this.kept[`winner-${key}`])}</select>
        <button type="button" data-action="award" data-key="${escape(key)}">Defeated: to their hand</button></div></li>`)
      return `<h4>Boons in the last Encounter</h4><ul class="cards">${rows.join('')}</ul>`
    }

    setupPanel(current) {
      const { state } = current
      const last = [...state.history].reverse().map(entry => `<li>${entry.moves.map(m =>
        `${escape(current.cards.get(m.key)?.name ?? m.key)}: ${escape(placeName(m.from))} → ${escape(placeName(m.to))}`)
        .join('<br>')}</li>`)
      const start = state.started
        ? `<p>Starting Threats drawn. Seed: <code>${escape(state.seed)}</code></p>`
        : `<div class="bar"><input name="seed" data-keep="seed" placeholder="Seed" value="${escape(this.kept.seed ?? '')}">
             <input name="players" data-keep="players" type="number" min="1" title="Players"
               value="${escape(this.kept.players ?? (players().length || 4))}">
             <button type="button" data-action="start">Draw starting Threats</button></div>`
      const rooms = [...current.rooms.keys()].map(key => [key, roomName(key)])
      return `<div class="bar"><button type="button" data-action="setup">Set up or update cards</button>
        <button type="button" data-action="boons">Make Boon items</button></div>
        ${start}
        <div class="bar">
          <select data-keep="enterRoom">${options([['', 'Room'], ...rooms], this.kept.enterRoom)}</select>
          <button type="button" data-action="enter">Enter Room</button>
          <button type="button" data-action="encounter">Start Encounter</button>
        </div>
        ${this.winnings(current)}
        ${this.pairsInPlay(current)}
        <div class="bar"><button type="button" data-action="undo">Undo last</button></div>
        <ol class="cards">${last.join('')}</ol>`
    }

    refresh() {
      const { search = '', side = '', room = '' } = this.kept
      for (const row of this.element.querySelectorAll('li[data-name]')) {
        row.hidden = !row.dataset.name.includes(fold(search.trim()))
          || (side && row.dataset.side !== side)
          || (room && !row.dataset.rooms.split(' ').includes(room))
      }
    }
  }

  Picker = class extends Base {
    static DEFAULT_OPTIONS = {
      id: `${ID}-pick`,
      classes: [ID],
      window: { title: 'Pick a Pair' },
      position: { width: 640 },
      actions: {
        async send() {
          const sent = await attempt(() => request('pick', { boon: this.kept.boon, threat: this.kept.threat }))
          if (sent) {
            ui.notifications.info('Your Pair is in.')
            await this.close()
          }
        },
      },
    }

    // The cards in the Deck, in two lists. Hovering a card shows its text. No numbers.
    async html(current) {
      this.cards = current.cards
      if (!game.user.isGM && current.state.pairs[game.user.id]) {
        return '<p>You have already picked your pair. The GM must offer you to pick again first.</p>'
      }
      const rows = side => [...current.cards.values()]
        .filter(c => c.side === side && placeOf(current, c.key) === 'deck')
        .filter(c => side !== 'boon' || game.user.isGM || unlocked(c, partyLevel()))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(c => {
          const where = c.rooms.map(r => current.rooms.has(r) ? roomName(r) : r).join(', ')
          const tip = `${c.text} (${where})${twinText(c) ? ` ${twinText(c)}` : ''}`
          return `<li data-name="${escape(fold(c.name))}" data-tooltip="${escape(tip)}" data-tooltip-direction="UP">
            <label><input type="radio" name="${side}" data-keep="${side}" value="${escape(c.key)}"${this.kept[side] === c.key ? ' checked' : ''}>
            ${escape(c.name)}</label></li>`
        })
      return `<p>Pick one Boon card and one Threat card.</p>
        <div class="bar"><input type="search" data-keep="search" placeholder="Name" value="${escape(this.kept.search ?? '')}"></div>
        <div class="pick">
          <section><h4>Boon card</h4><ul class="choices">${rows('boon').join('')}</ul></section>
          <section><h4>Threat card</h4><ul class="choices">${rows('threat').join('')}</ul></section>
        </div>
        <p data-text></p>
        <div class="bar"><button type="button" data-action="send">Add my Pair</button></div>`
    }

    refresh() {
      const search = fold((this.kept.search ?? '').trim())
      for (const row of this.element.querySelectorAll('li[data-name]')) row.hidden = !row.dataset.name.includes(search)
      const line = this.element.querySelector('[data-text]')
      if (line) {
        line.textContent = ['boon', 'threat'].map(side => this.cards?.get(this.kept[side])).filter(Boolean)
          .map(card => `${card.name}: ${card.text}${twinText(card) ? ` ${twinText(card)}` : ''}`).join('\n')
      }
    }
  }

  // A Player's own hand: each card's picture, which opens larger, and Play for a Boon.
  Hand = class extends Base {
    static DEFAULT_OPTIONS = {
      id: `${ID}-hand`,
      classes: [ID],
      window: { title: 'My hand', icon: 'fa-solid fa-hand' },
      position: { width: 480, height: 520 },
      actions: {
        zoom(event, target) {
          new foundry.applications.apps.ImagePopout({ src: target.dataset.src, window: { title: target.dataset.name } })
            .render({ force: true })
        },
        play(event, target) { return play(target.dataset.key) },
      },
    }

    async html(current) {
      const mine = [...current.cards.values()]
        .filter(c => placeOf(current, c.key) === `hand:${game.user.id}`)
        .sort((a, b) => a.name.localeCompare(b.name))
      if (!mine.length) return '<p>Your hand is empty.</p>'
      const rows = mine.map(card => `<li>
        ${card.img ? `<img class="face" src="${escape(card.img)}" alt="" data-action="zoom" data-src="${escape(card.img)}" data-name="${escape(card.name)}">` : ''}
        <div><b>${escape(card.name)}</b> <em class="${card.side}">${card.side === 'boon' ? 'Boon' : isModifier(card) ? 'Threat modifier' : 'Threat'}</em>
          <small>${escape(twinText(card))}</small><span>${escape(card.text)}</span>
          ${card.side === 'boon' ? `<button type="button" data-action="play" data-key="${escape(card.key)}">Play</button>` : ''}</div></li>`)
      return `<ul class="cards hand">${rows.join('')}</ul>`
    }
  }
}

async function Manager_move() {
  const keys = [...this.element.querySelectorAll('li[data-name]:not([hidden]) input:checked')].map(i => i.value)
  const target = this.kept.target ?? 'stack'
  const top = target === 'stack-top'
  await attempt(() => request('move', { keys, to: top ? 'stack' : target, top }))
}

export function openManager() {
  define()
  manager ??= new Manager()
  return attempt(() => manager.render({ force: true }))
}

export function openPick() {
  define()
  picker ??= new Picker()
  return attempt(() => picker.render({ force: true }))
}

// A Player's hand as a fan of pictures at the bottom of the screen. Cards sort by name and fan out from the middle.
export function handHtml(current, userId) {
  const mine = [...current.cards.values()]
    .filter(c => placeOf(current, c.key) === `hand:${userId}`)
    .sort((a, b) => a.name.localeCompare(b.name))
  const mid = (mine.length - 1) / 2
  return mine.map((card, i) => `<div class="uf-card" style="--r:${((i - mid) * 5).toFixed(1)};--d:${((i - mid) ** 2).toFixed(2)}"
    data-key="${escape(card.key)}" data-side="${card.side}" data-name="${escape(card.name)}">
    ${card.img ? `<img class="small" src="${escape(card.img)}" alt="${escape(card.name)}" draggable="false"><img class="big" src="${escape(card.img)}" alt="" draggable="false">` : `<b>${escape(card.name)}</b>`}</div>`).join('')
}

let tray
const drawTray = async () => { if (tray) tray.innerHTML = handHtml(await table(), game.user.id) }

// Click a Boon in the fan to play it; a Threat only enlarges on hover.
async function playFromTray(event) {
  const card = event.target.closest('[data-key]')
  if (!card || card.dataset.side !== 'boon') return
  const yes = await foundry.applications.api.DialogV2.confirm({
    window: { title: 'Play a card' },
    content: `<p>Play ${escape(card.dataset.name)}?</p>`,
  })
  if (yes) await play(card.dataset.key)
}

// The fan stands on screen for every Player, and the My hand button shows or hides it.
export function mountTray() {
  if (game.user.isGM || tray) return
  tray = document.createElement('div')
  tray.id = 'underfoot-hand'
  tray.addEventListener('click', playFromTray)
  document.body.append(tray)
  return drawTray()
}

export function toggleTray() {
  if (!tray) return mountTray()
  tray.hidden = !tray.hidden
}

export function openHand() {
  define()
  hand ??= new Hand()
  return attempt(() => hand.render({ force: true }))
}

let timer
// Many card changes arrive together; draw the open windows once.
export function redraw() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    for (const open of [manager, hand]) if (open?.rendered) open.render()
    drawTray()
  }, 100)
}
