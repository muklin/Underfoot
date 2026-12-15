// Foundry entry: settings, Players' requests, macro commands, buttons.

import { ID, applyMoves, ensureHands, loadData, readTable, refreshCards, saveState } from './store.mjs'
import { apply, arrivals, bars, can, cardTitle, escape, placeOf, randomDraw, roomName, twinText } from './table.mjs'
import { mountTray, openHand, openManager, openPick, redraw, toggleTray } from './windows.mjs'
import { FOLDER as BOONS, buildBoons, roundOf } from './boons.mjs'

const SOCKET = `module.${ID}`
const REPLY_MS = 15000
const pending = new Map()
let data
let queue = Promise.resolve()

export const rightsOf = user => ({
  isGM: user.isGM,
  who: game.settings.get(ID, 'who'),
})

export async function table() {
  data ??= await loadData()
  return readTable(data)
}

// One change at a time, so two requests never act on the same cards.
const inTurn = task => {
  const result = queue.then(task)
  queue = result.catch(() => {})
  return result
}

const gmIds = () => game.users.filter(u => u.isGM).map(u => u.id)

// The highest level among the Players' characters.
export const partyLevel = () => Math.max(1, ...game.users.filter(u => !u.isGM)
  .map(u => u.character?.system?.details?.level ?? 0))

// The Player's character, and a copy of the card's item on it.
async function makeItem(user, card) {
  const actor = user.character ?? game.actors.find(a => a.type === 'character' && a.testUserPermission(user, 'OWNER'))
  if (!actor) throw new Error('you have no character to give it to')
  const source = game.items.find(i => i.name === card.name && i.folder?.name === BOONS)
  if (!source) throw new Error(`there is no item called "${card.name}" in the folder ${BOONS}`)
  const data = source.toObject()
  for (const key of ['_id', 'folder', 'ownership', 'sort']) delete data[key]
  const [item] = await actor.createEmbeddedDocuments('Item', [data])
  return { actor, item }
}

// Runs on a Gamemaster's screen only.
async function perform(action, args, userId) {
  const user = game.users.get(userId)
  if (!user || !can(action, rightsOf(user))) throw new Error('you may not do that')
  if (action === 'award') {
    const winner = game.users.get(args.userId)
    if (args.userId && (!winner || winner.isGM)) throw new Error('choose a Player')
  }
  const current = await table()
  const result = apply(current, action, action === 'pick' ? { ...args, level: partyLevel() } : args, userId, user.isGM)
  // The item comes first, so a missing item leaves the card in the hand.
  // An event card makes no item: playing it says what happens.
  const event = action === 'play' && result.card.boon?.type === 'event'
  const made = action === 'play' && !event ? await makeItem(user, result.card) : null
  try {
    await applyMoves(current, result.moves)
    await saveState(result.state)
  } catch (error) {
    await made?.item.delete()
    throw error
  }
  if (made) {
    await ChatMessage.implementation.create({
      speaker: { alias: 'Underfoot' },
      whisper: [...new Set([userId, ...gmIds()])],
      content: `<p>${escape(user.name)} plays ${escape(cardTitle(result.card))}: ${escape(made.item.name)} is now in ${escape(made.actor.name)}'s inventory.</p>`,
    })
  }
  if (event) {
    await ChatMessage.implementation.create({
      speaker: { alias: 'Underfoot' },
      whisper: [...new Set([userId, ...gmIds()])],
      content: `<p>${escape(user.name)} plays ${escape(cardTitle(result.card))}.</p><p>${escape(result.card.boon.effect)}</p>`,
    })
  }
  if (action === 'award') {
    const winner = game.users.get(args.userId)
    await ChatMessage.implementation.create({
      speaker: { alias: 'Underfoot' },
      whisper: [...new Set([args.userId, ...gmIds()])],
      content: `<p>${escape(winner.name)} wins ${escape(cardTitle(result.card))}: it is in their hand.</p>`,
    })
  }
  if (action === 'draw') {
    const { card } = result
    await ChatMessage.implementation.create({
      speaker: { alias: 'Encounter stack' },
      whisper: args.showAll ? [] : [...new Set([userId, ...gmIds()])],
      content: `<img src="${escape(card.img ?? '')}" alt=""><p><strong>${escape(cardTitle(card))}</strong></p><p>${escape(card.text)}</p>`
        + (card.twin ? `<p>${escape(twinText(card))}</p>` : ''),
    })
  }
  if (action === 'encounter') {
    const list = cards => cards.map(c => escape(cardTitle(c))).join(' and ')
    const out = result.drawn.filter(c => !result.kept.includes(c))
    await ChatMessage.implementation.create({
      speaker: { alias: 'Encounter' },
      whisper: args.showAll ? [] : gmIds(),
      content: `<p>${escape(roomName(args.room))}: drew ${list(result.drawn)}.</p>`
        + (result.kept.length ? `<p><strong>The Encounter:</strong> ${list(result.kept)}.</p>`
          : '<p><strong>Nothing remains.</strong> The Encounter ends: the party has free passage.</p>')
        + (out.length && result.kept.length ? `<p>Discarded: ${list(out)}.</p>` : ''),
    })
  }
  if (action === 'enter') {
    await ChatMessage.implementation.create({
      speaker: { alias: 'Underfoot' },
      whisper: gmIds(),
      content: `<p>Entering ${escape(roomName(args.room))}: ${result.card
        ? `${escape(cardTitle(result.card))} joins the Deck.` : 'no Threat for this Room is left in the reserve.'}</p>`,
    })
  }
  // The Gamemaster is told who added what; nobody else is.
  if (action === 'pick') {
    const { pair } = result
    await ChatMessage.implementation.create({
      speaker: { alias: 'Underfoot' },
      whisper: gmIds(),
      content: `<p>${escape(user.name)} added a Pair: ${escape(cardTitle(pair.boon))} and ${escape(cardTitle(pair.threat))}.</p>`,
    })
  }
  return { name: result.card?.name, item: Boolean(made) }
}

// A Gamemaster acts directly. A Player asks the Gamemaster's screen to act.
export function request(action, args = {}) {
  if (game.user.isGM) return inTurn(() => perform(action, args, game.user.id))
  const gm = game.users.activeGM
  if (!gm) return Promise.reject(new Error('a Gamemaster must be connected'))
  const id = foundry.utils.randomID()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error('the Gamemaster did not answer'))
    }, REPLY_MS)
    pending.set(id, { resolve, reject, timer })
    game.socket.emit(SOCKET, { type: 'request', id, action, args }, { recipients: [gm.id] })
  })
}

// `senderId` comes from the Foundry server, not from the message.
async function receive(message, senderId) {
  if (message.type === 'reply') {
    const waiting = pending.get(message.id)
    if (!waiting || !game.users.get(senderId)?.isGM) return
    pending.delete(message.id)
    clearTimeout(waiting.timer)
    return message.error ? waiting.reject(new Error(message.error)) : waiting.resolve(message.result)
  }
  if (message.type !== 'request' || game.users.activeGM?.id !== game.user.id) return
  const reply = { type: 'reply', id: message.id }
  try {
    reply.result = await inTurn(() => perform(message.action, message.args, senderId))
  } catch (error) {
    reply.error = error.message
  }
  game.socket.emit(SOCKET, reply, { recipients: [senderId] })
}

// Creates stacks, takes in new cards, refreshes card text.
export function setup(newPlace) {
  if (!game.user.isGM) return Promise.reject(new Error('a Gamemaster sets up the cards'))
  return inTurn(async () => {
    data = await loadData()
    const current = readTable(data)
    await refreshCards(current)
    const result = arrivals(current, newPlace)
    await applyMoves(current, result.moves)
    await saveState(result.state)
    return result.count
  })
}

// Gamemaster: makes or remakes the items in the folder "Underfoot Boons" from the library.
export async function makeBoons() {
  if (!game.user.isGM) throw new Error('a Gamemaster makes the Boon items')
  data = await loadData()
  const done = await buildBoons(data.cards)
  ui.notifications.info(`Underfoot: ${done.made} Boon items made, ${done.removed} removed.`)
  if (done.failed.length) ui.notifications.warn(`Underfoot: not made: ${done.failed.join('; ')}`, { permanent: true })
  return done
}

// Macro commands. Each runs with the rights of whoever triggers it.
const api = {
  makeBoons: () => makeBoons(),
  randomCards: async (room, seed) => {
    const { cards, rooms } = await loadData()
    return randomDraw(cards, new Map(Object.entries(rooms)), room, seed)
  },
  // Puts drawn cards in a place (the GM's own hand, or the Discard). A card already there stays; a card in a
  // Player's hand is left alone. Says which moved and which were left.
  file: async (keys, to) => {
    const current = await table()
    const moved = [], left = []
    for (const key of keys) {
      const here = placeOf(current, key)
      if (here === to) continue
      if (here.startsWith('hand:') && !game.users.get(here.slice(5))?.isGM) left.push(key)
      else moved.push(key)
    }
    if (moved.length) await request('move', { keys: moved, to })
    return { moved, left }
  },
  open: () => openManager(),
  pickWindow: () => openPick(),
  draw: ({ room = '', showAll = false } = {}) => request('draw', { room, showAll }),
  move: (cards, to, { top = false } = {}) => request('move', { keys: [cards].flat(), to, top }),
  addToStack: (cards, options) => api.move(cards, 'stack', options),
  addToDeck: cards => api.move(cards, 'deck'),
  // Starts an Encounter in a Room: the Encounter draw. Chat goes to the Gamemaster, or to everyone.
  encounter: (room, { showAll = false } = {}) => request('encounter', { room, showAll }),
  // Plays a Boon from your own hand into the Discard, and puts its item in your character's inventory.
  play: card => request('play', { key: card }),
  // The last Encounter is defeated: a Boon that was in it goes into a Player's hand.
  award: (card, userId) => request('award', { key: card, userId }),
  // The party enters a Room: adds one Threat of that Room from the reserve to the Deck.
  enterRoom: room => request('enter', { room }),
  // Lets a Player add another Pair: a user id, or nothing for everyone.
  resetPair: userId => request('reset', userId ? { userId } : { all: true }),
}

Hooks.once('init', () => {
  const register = (name, options) => game.settings.register(ID, name, { scope: 'world', onChange: redraw, ...options })
  // Who may open the card manager changes with this.
  const rights = () => { redraw(); ui.controls?.render({ reset: true }) }
  register('state', { config: false, type: Object, default: {} })
  register('who', {
    onChange: rights,
    name: 'Who may draw and move cards',
    config: true,
    type: String,
    default: 'gm',
    choices: {
      gm: 'Gamemaster only',
      all: 'Any Player',
    },
  })
  game.modules.get(ID).api = api
})

// One Gamemaster makes the hands: at start, and for each new Player.
const makeHands = () => { if (game.users.activeGM?.id === game.user.id) inTurn(ensureHands).catch(() => {}) }
Hooks.once('ready', () => { game.socket.on(SOCKET, receive); makeHands(); mountTray() })
Hooks.on('createUser', makeHands)

// A Boon marked once a round is refused a second casting in the same round of a fight.
Hooks.on('dnd5e.preUseLinkedSpell', ({ item }) => {
  const now = roundOf(game.combat)
  if (!now || !item.getFlag(ID, 'oncePerRound') || item.getFlag(ID, 'usedRound') !== now) return true
  ui.notifications.warn(`${item.name}: not twice in one round.`)
  return false
})
Hooks.on('dnd5e.postUseLinkedSpell', ({ item }) => {
  const now = roundOf(game.combat)
  // The last use destroys the item.
  if (now && item.getFlag(ID, 'oncePerRound') && item.actor?.items.has(item.id)) item.setFlag(ID, 'usedRound', now)
})

// Foundry's own Draw, Pass and Deal buttons keep the same rule: no Threat goes into a hand.
function refuse(stacks, cards) {
  // The GM's own hand may hold a Threat; a Player's hand holds Boons only.
  if (!stacks.some((stack, i) => stack.getFlag(ID, 'role') === 'hand'
    && cards[i].some(card => bars(card.flags?.[ID]?.side, 'hand:', game.users.get(stack.getFlag(ID, 'userId'))?.isGM)))) return true
  ui.notifications.warn("Underfoot: only a Boon can go into a Player's hand.")
  return false
}
Hooks.on('passCards', (_from, to, { toCreate }) => refuse([to], [toCreate]))
Hooks.on('dealCards', (_from, to, { toCreate }) => refuse(to, toCreate))

for (const hook of ['createCard', 'updateCard', 'deleteCard']) Hooks.on(hook, () => redraw())

Hooks.on('getSceneControlButtons', controls => {
  const tools = controls.tokens?.tools
  if (!tools) return
  const button = (name, title, icon, open, visible = true) => {
    tools[name] = { name, title, icon, button: true, visible, order: Object.keys(tools).length, onChange: open }
  }
  button('underfootPick', 'Pick a Pair', 'fa-solid fa-hand-sparkles', () => openPick())
  button('underfootHand', 'My hand', 'fa-solid fa-hand', () => toggleTray(), !game.user.isGM)
  const rights = rightsOf(game.user)
  button('underfootCards', 'Underfoot cards', 'fa-solid fa-layer-group', () => openManager(),
    can('draw', rights) || can('move', rights))
})
