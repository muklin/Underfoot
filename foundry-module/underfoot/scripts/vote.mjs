// The Pitch vote: the GM's list and ballot setup, and the Players' ballot.
// The list and the vote are world settings; a Player's vote is a mark on their own user.
// Secret and private mean hidden on screen.

import { ballots, bookOf, closeVote, leaders, removePitch, savePitch, startVote, tally, voting } from './vote-logic.mjs'

const ID = 'underfoot'

const book = () => bookOf(game.settings.get(ID, 'pitches'))
const current = () => game.settings.get(ID, 'vote') ?? {}
const players = () => game.users.filter(u => !u.isGM)
const picks = vote => ballots(vote, game.users.map(u => ({ id: u.id, isGM: u.isGM, mark: u.getFlag(ID, 'vote') })))
const escape = text => foundry.utils.escapeHTML(String(text ?? ''))
const nameOf = id => game.users.get(id)?.name ?? 'unknown'

async function attempt(task) {
  try {
    await task()
    return true
  } catch (error) {
    ui.notifications.warn(error.message)
    return false
  }
}

const saveBook = value => game.settings.set(ID, 'pitches', value)
const saveVote = value => game.settings.set(ID, 'vote', value)

// ---- GM actions

export async function send(ids, open) {
  const result = startVote(book(), current(), ids, open)
  await saveBook(result.book)
  await saveVote(result.vote)
}

export async function close(choice) {
  const vote = current()
  const result = closeVote(book(), vote, voting(vote) ? picks(vote) : {}, choice)
  if (result.tie) return result
  await saveBook(result.book)
  await saveVote(result.vote)
  const winner = result.vote.options.find(o => o.id === result.vote.winner)
  await ChatMessage.implementation.create({
    speaker: { alias: 'Underfoot' },
    content: `<p>The vote is in: <strong>${escape(winner.title)}</strong></p>`,
  })
  return result
}

export const cancel = () => saveVote({})

export async function cast(choice) {
  const vote = current()
  if (game.user.isGM) throw new Error('the GM does not vote')
  if (!voting(vote)) throw new Error('the vote is closed')
  await game.user.setFlag(ID, 'vote', { poll: vote.id, choice })
}

async function editPitch(pitch) {
  const row = (label, field) => `<div class="form-group"><label>${label}</label><div class="form-fields">${field}</div></div>`
  const data = await foundry.applications.api.DialogV2.input({
    window: { title: pitch ? 'Change Pitch' : 'New Pitch' },
    position: { width: 520 },
    content: row('Title', `<input type="text" name="title" value="${escape(pitch?.title)}" autofocus>`)
      + row('A few lines', `<textarea name="text" rows="5">${escape(pitch?.text)}</textarea>`),
    ok: { label: 'Save' },
  })
  if (data) await attempt(() => saveBook(savePitch(book(), { id: pitch?.id, title: data.title, text: data.text })))
}

// ---- What each window shows

const lines = text => escape(text).replace(/\n/g, '<br>')
const voters = (vote, made, option) => Object.entries(made).filter(([, c]) => c === option.id).map(([id]) => escape(nameOf(id)))

export function gmHtml(vote, list, made, { ticked, open, tie }) {
  if (voting(vote)) {
    const counts = tally(vote, made)
    const tied = tie ? leaders(vote, made).map(o => o.id) : []
    const rows = vote.options.map(o => `<li><b>${escape(o.title)}</b>: ${counts[o.id]}
      <small>${voters(vote, made, o).join(', ')}</small>
      ${tied.includes(o.id) ? `<button type="button" data-action="declare" data-id="${o.id}">Choose this one</button>` : ''}</li>`)
    const waiting = players().filter(u => !made[u.id]).map(u => escape(u.name))
    return `<p>${vote.open ? 'Open' : 'Secret'} vote running.</p><ul>${rows.join('')}</ul>
      <p>${waiting.length ? `Not voted: ${waiting.join(', ')}` : 'Everyone has voted.'}</p>
      ${tie ? '<p><strong>A tie: choose the winner.</strong></p>' : ''}
      <button type="button" data-action="closeVote">Close vote</button>
      <button type="button" data-action="cancelVote">Cancel vote</button>`
  }
  const won = vote.status === 'done' ? vote.options.find(o => o.id === vote.winner) : null
  const rows = list.pitches.map(p => `<li><label><input type="checkbox" data-id="${p.id}" ${ticked.has(p.id) ? 'checked' : ''}> <b>${escape(p.title)}</b></label>
    <p>${lines(p.text)}</p>
    <button type="button" data-action="edit" data-id="${p.id}">Change</button>
    <button type="button" data-action="remove" data-id="${p.id}">Delete</button></li>`)
  const chosen = list.chosen.map(p => `<li>${escape(p.title)}</li>`).reverse()
  return `${won ? `<p>Last vote: <strong>${escape(won.title)}</strong> won.</p>` : ''}
    ${rows.length ? `<ul class="plain">${rows.join('')}</ul>` : '<p>No Pitches yet.</p>'}
    <button type="button" data-action="add">New Pitch</button>
    <label><input type="checkbox" data-open ${open ? 'checked' : ''}> Open vote (Players see who picked what)</label>
    <button type="button" data-action="send">Send to Players</button>
    ${chosen.length ? `<h4>Won earlier</h4><ul>${chosen.join('')}</ul>` : ''}`
}

export function playerHtml(vote, made, userId) {
  if (voting(vote)) {
    const mine = made[userId]
    const rows = vote.options.map(o => `<li><b>${escape(o.title)}</b>
      <p>${lines(o.text)}</p>
      ${vote.open ? `<p><small>${voters(vote, made, o).join(', ')}</small></p>` : ''}
      <button type="button" data-action="vote" data-id="${o.id}">${mine === o.id ? '✔ Your vote' : 'Vote for this'}</button></li>`)
    return `<p>What should happen next? You may change your vote until it closes.</p><ul>${rows.join('')}</ul>`
  }
  if (vote.status !== 'done') return '<p>No vote is running.</p>'
  const rows = vote.options.map(o => `<li>${o.id === vote.winner ? '<strong>' : ''}${escape(o.title)}: ${vote.counts[o.id]}${o.id === vote.winner ? '</strong> (won)' : ''}</li>`)
  return `<p>The vote is closed.</p><ul>${rows.join('')}</ul>`
}

// ---- The window

let Window, shown

function define() {
  const { ApplicationV2 } = foundry.applications.api
  Window = class extends ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id: 'underfoot-vote',
      window: { title: 'Pitch vote', icon: 'fa-solid fa-square-poll-vertical', resizable: true },
      position: { width: 520, height: 'auto' },
      actions: {
        add() { return editPitch() },
        edit(event, target) { return editPitch(book().pitches.find(p => p.id === target.dataset.id)) },
        async remove(event, target) {
          const pitch = book().pitches.find(p => p.id === target.dataset.id)
          const yes = pitch && await foundry.applications.api.DialogV2.confirm({
            window: { title: 'Delete Pitch' }, content: `<p>Delete ${escape(pitch.title)}?</p>`,
          })
          if (yes) await attempt(() => saveBook(removePitch(book(), pitch.id)))
        },
        async send() {
          if (await attempt(() => send([...this.ticked], this.open))) this.ticked.clear()
        },
        closeVote() {
          return attempt(async () => {
            this.tie = Boolean((await close()).tie)
            if (this.tie) this.render()
          })
        },
        declare(event, target) {
          return attempt(async () => { await close(target.dataset.id); this.tie = false })
        },
        cancelVote() { this.tie = false; return attempt(cancel) },
        vote(event, target) { return attempt(() => cast(target.dataset.id)) },
      },
    }

    ticked = new Set()
    open = false
    tie = false

    async _renderHTML() {
      const vote = current()
      const made = voting(vote) ? picks(vote) : {}
      const box = document.createElement('div')
      const body = game.user.isGM ? gmHtml(vote, book(), made, this) : playerHtml(vote, made, game.user.id)
      // A long list scrolls inside the window.
      box.innerHTML = `<div style="max-height:70vh;overflow-y:auto">${body}</div>`
      return box
    }

    _replaceHTML(result, content) {
      content.replaceChildren(result)
    }

    _onRender() {
      for (const box of this.element.querySelectorAll('input[data-id]')) {
        box.addEventListener('change', () => this.ticked[box.checked ? 'add' : 'delete'](box.dataset.id))
      }
      this.element.querySelector('input[data-open]')?.addEventListener('change', event => { this.open = event.target.checked })
    }
  }
}

export function openVote() {
  if (!Window) define()
  shown ??= new Window()
  return attempt(() => shown.render({ force: true }))
}

const refresh = () => { if (shown?.rendered) shown.render() }

if (typeof Hooks !== 'undefined') {
  Hooks.once('init', () => {
    game.settings.register(ID, 'pitches', { scope: 'world', config: false, type: Object, default: {}, onChange: refresh })
    // A new vote, or its result, opens on every Player's screen.
    game.settings.register(ID, 'vote', {
      scope: 'world', config: false, type: Object, default: {},
      onChange: vote => (!game.user.isGM && vote?.status ? openVote() : refresh()),
    })
  })
  // A Player who arrives during a vote, and has not voted, is asked.
  Hooks.once('ready', () => {
    Object.assign(game.modules.get(ID).api ??= {}, { pitchVote: openVote })
    const vote = current()
    if (!game.user.isGM && voting(vote) && !picks(vote)[game.user.id]) openVote()
  })
  Hooks.on('updateUser', refresh)
  Hooks.on('getSceneControlButtons', controls => {
    const tools = controls.tokens?.tools
    if (!tools) return
    tools.underfootVote = {
      name: 'underfootVote', title: 'Pitch vote', icon: 'fa-solid fa-square-poll-vertical',
      button: true, visible: true, order: Object.keys(tools).length, onChange: () => openVote(),
    }
  })
}
