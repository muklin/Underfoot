// A random Encounter's life: made (cards, map, hidden foes, a whisper to the GM), set up (the combat),
// and finished (reward, Boon, clean-up). The card table is not touched until a Boon is given.

import { canReduce, cast, challengeOf, chooseMap, isVillage, kindOf, mapChoices, pageFor, scaleCreatures, shareOf, slim } from './random-logic.mjs'

const ID = 'underfoot'
const FOLDER = 'Random Encounters'
const MAPS = 'Battlemaps'
const WALL = 'Wallspace'
const HERO_COLUMN = 0.2
const STANDARD = 'Deck'
const PICTURE = 'Scenes/deck/deck.webp'

const escape = text => foundry.utils.escapeHTML(String(text ?? ''))

const folderFor = async type => game.folders.find(f => f.type === type && f.name === FOLDER)
  ?? Folder.implementation.create({ name: FOLDER, type })

// A battlemap for the place, from the folder "Battlemaps": its own ("Kitchen", "Kitchen 2") and the wall map
// "Wallspace", chosen by the turn; else a Village's own scene of that name; else the standard one.
function mapsFor(place) {
  const maps = game.scenes.filter(scene => scene.folder?.name === MAPS)
  return {
    rooms: maps.filter(scene => scene.name === place || scene.name.startsWith(`${place} `)),
    // Only a Village keeps its own scene. Every other place offers its own maps and the wall map.
    place: isVillage(place) ? game.scenes.find(scene => scene.name === place) : null,
    wall: maps.find(scene => scene.name === WALL),
    standard: game.scenes.find(scene => scene.name === STANDARD),
  }
}

async function makeScene(name, template) {
  const data = template ? template.toObject() : { levels: [{ name: 'Map', background: { src: PICTURE } }] }
  for (const key of ['_id', 'sort', 'ownership', '_stats', 'thumb']) delete data[key]
  const folder = await folderFor('Scene')
  return Scene.implementation.create({ ...data, name, folder: folder.id, active: false, navigation: true, navName: '', tokens: [], journal: null })
}

// The world's creature of that name, else the published one, brought into the world.
async function actorFor(name) {
  const own = game.actors.find(actor => actor.name === name && actor.type === 'npc')
  if (own) return own
  const pack = game.packs.get('dnd5e.actors24')
  const found = pack?.index.find(actor => actor.name === name)
  if (!found) return null
  const folder = await folderFor('Actor')
  return game.actors.importFromCompendium(pack, found._id, { folder: folder.id })
}

// Tokens in rows from the middle of the map, hidden until the GM shows them.
async function placeFoes(scene, creatures) {
  const grid = scene.grid.size || 100
  const level = scene.levels?.contents?.[0]?.id
  const tokens = []
  let x = Math.round(scene.width / 2), y = Math.round(scene.height / 2), tallest = 0
  for (const creature of creatures) {
    const actor = creature.missing ? null : await actorFor(creature.name)
    if (!actor) { creature.missing = true; continue }
    for (let n = 0; n < creature.count; n++) {
      const token = (await actor.getTokenDocument({ x, y, hidden: true, ...(level ? { level } : {}) })).toObject()
      tokens.push(token)
      tallest = Math.max(tallest, token.height ?? 1)
      x += (token.width ?? 1) * grid
      if (x > scene.width * 0.8) { x = Math.round(scene.width / 2); y += tallest * grid; tallest = 0 }
    }
  }
  return tokens.length ? scene.createEmbeddedDocuments('Token', tokens) : []
}

let busy = false

const heroes = () => game.actors.filter(actor => actor.type === 'character' && actor.hasPlayerOwner)
const ownerOf = actor => game.users.find(user => !user.isGM && actor.testUserPermission(user, 'OWNER'))
const gms = () => game.users.filter(user => user.isGM).map(user => user.id)

// Each creature of the Threat with its challenge rating and XP, read without bringing anything into the world.
async function rate(creatures) {
  const pack = game.packs.get('dnd5e.actors24')
  const rated = []
  for (const creature of creatures) {
    let actor = creature.missing ? null : game.actors.find(a => a.name === creature.name && a.type === 'npc')
    const found = !actor && !creature.missing && pack?.index.find(a => a.name === creature.name)
    if (found) actor = await pack.getDocument(found._id)
    rated.push({ ...creature, cr: actor?.system.details?.cr ?? null, xp: actor?.system.details?.xp?.value ?? 0, missing: creature.missing || !actor })
  }
  return rated
}

// Shows the three cards and asks what to do: play it now, keep the cards in the GM's hand, or discard them.
// The map is a drop-down of the place's maps; empty is random. Closing the window changes nothing.
async function decide(drawn, place) {
  const choices = mapChoices(mapsFor(place))
  const rated = await rate(cast(drawn.threat.threat))
  const canDown = canReduce(rated)
  const challengeHtml = level => {
    const { text, xp } = challengeOf(scaleCreatures(rated, level))
    return text ? `<b>Challenge</b>: ${escape(text)}. ${xp} XP in all.` : ''
  }
  const LEVELS = { '-1': 'Fewer (about half)', 0: 'As drawn', 1: 'More (about double)' }
  const picture = card => card ? `<figure style="margin:0;flex:1"><img src="${escape(card.img)}" alt="${escape(card.name)}" style="width:100%;border:0"></figure>` : ''
  const says = (label, card) => card ? `<p><b>${label}${escape(card.name)}</b>: ${escape(card.threat?.effect ?? card.text ?? '')}</p>` : ''
  const content = `<div style="display:flex;gap:1%">${picture(drawn.threat)}${picture(drawn.modifier)}${picture(drawn.boon)}</div>
    ${says('', drawn.threat)}${rated.length ? `<p data-challenge>${challengeHtml(0)}</p>
    <div class="form-group"><label>Creatures</label><div class="form-fields">
      <button type="button" data-step="-1" style="flex:0 0 3em">&minus;</button><span data-level style="text-align:center"></span>
      <button type="button" data-step="1" style="flex:0 0 3em">+</button><input type="hidden" name="level" value="0"></div></div>` : ''}${says('If it fires, ', drawn.modifier)}
    <div class="form-group"><label>Map</label><div class="form-fields"><select name="map">${option('', 'Random')}${choices.map(scene => option(scene.id, scene.name)).join('')}</select></div></div>`
  const button = (action, label, icon, extra = {}) => ({
    action, label, icon, ...extra,
    callback: (_event, target) => ({ action, ...new foundry.applications.ux.FormDataExtended(target.form).object }),
  })
  return foundry.applications.api.DialogV2.wait({
    window: { title: `New Random Encounter: ${place}` }, position: { width: 720 }, content, rejectClose: false,
    // One step each way: fewer creatures, or more. Down is not offered for a lone creature.
    render: (_event, dialog) => {
      const root = dialog.element
      const level = root.querySelector('[name=level]')
      if (!level) return
      const show = () => {
        const n = Number(level.value)
        root.querySelector('[data-challenge]').innerHTML = challengeHtml(n)
        root.querySelector('[data-level]').textContent = LEVELS[n]
        root.querySelector('[data-step="-1"]').disabled = n <= -1 || !canDown
        root.querySelector('[data-step="1"]').disabled = n >= 1
      }
      for (const step of root.querySelectorAll('[data-step]')) {
        step.addEventListener('click', () => { level.value = Math.max(-1, Math.min(1, Number(level.value) + Number(step.dataset.step))); show() })
      }
      show()
    },
    buttons: [
      button('play', 'Play', 'fa-solid fa-play', { default: true }),
      button('hand', 'Add to hand', 'fa-solid fa-hand'),
      button('discard', 'Discard', 'fa-solid fa-trash'),
    ],
  })
}

// Draws the three cards and asks. Play makes the Encounter and returns its Schedule entry (nothing is opened:
// the GM starts it from the Schedule). The cards in the hand or the Discard, or no answer, return nothing.
export async function makeRandomEncounter(place) {
  if (!game.user.isGM) throw new Error('only the GM makes a random Encounter')
  if (busy) throw new Error('still making the last one')
  const cards = game.modules.get('underfoot-cards')?.api
  if (!cards?.randomCards) throw new Error('turn on the Underfoot Cards add-on')
  busy = true
  try {
    const turn = game.settings.get(ID, 'randomCount')
    const drawn = await cards.randomCards(kindOf(place), `underfoot/random/${turn}/${place}`)
    await game.settings.set(ID, 'randomCount', turn + 1)

    const choice = await decide(drawn, place)
    if (!choice) return null
    if (choice.action !== 'play') {
      const to = choice.action === 'hand' ? `hand:${game.user.id}` : 'discard'
      const { moved, left } = await cards.file([drawn.threat, drawn.modifier, drawn.boon].filter(Boolean).map(card => card.key), to)
      ui.notifications.info(`${moved.length} cards ${choice.action === 'hand' ? 'are in your hand' : 'are in the Discard'}.${left.length ? ` ${left.length} in a Player's hand stayed there.` : ''}`)
      return null
    }

    const title = drawn.threat.name
    const scene = await makeScene(title, choice.map ? game.scenes.get(choice.map) : chooseMap(mapsFor(place), turn))
    const creatures = scaleCreatures(cast(drawn.threat.threat), Number(choice.level) || 0)
    const tokens = await placeFoes(scene, creatures)
    // What the foes are worth, by the rules book.
    const xp = tokens.reduce((sum, token) => sum + (game.actors.get(token.actorId)?.system.details?.xp?.value ?? 0), 0)

    await ChatMessage.implementation.create({
      speaker: { alias: 'Underfoot' }, whisper: gms(), content: pageFor(drawn, creatures, place, escape),
    })
    ui.notifications.info(`${title} is on the Schedule. Double-click it to start.`)
    return { id: `r${turn}-${scene.id}`, title, place, scene: scene.id, threat: slim(drawn.threat), modifier: slim(drawn.modifier), boon: slim(drawn.boon), xp, village: isVillage(place) }
  } finally {
    busy = false
  }
}

// ---- Starting: the map, the combat, everyone in it

async function addHeroes(scene) {
  const here = new Set(scene.tokens.map(token => token.actorId))
  const grid = scene.grid.size || 100
  const level = scene.levels?.contents?.[0]?.id
  const tokens = []
  let y = Math.round(scene.height / 2) - grid
  for (const actor of heroes().filter(actor => !here.has(actor.id))) {
    const token = (await actor.getTokenDocument({ x: Math.round(scene.width * HERO_COLUMN), y, ...(level ? { level } : {}) })).toObject()
    tokens.push(token)
    y += (token.height ?? 1) * grid
  }
  return tokens.length ? scene.createEmbeddedDocuments('Token', tokens) : []
}

// Double-click on the Schedule: go to the map, make the combat, and add every character. Not started.
export async function startRandom(entry) {
  if (!game.user.isGM) return
  const scene = game.scenes.get(entry.scene)
  if (!scene) throw new Error('its map has gone')
  await scene.view()
  let combat = game.combats.find(c => c.scene?.id === scene.id && c.getFlag(ID, 'random') === entry.id)
  combat ??= await Combat.implementation.create({ scene: scene.id, flags: { [ID]: { random: entry.id } } })
  // Set up, not started: the GM rolls initiative and begins when ready. Safe to do again.
  await addHeroes(scene)
  const have = new Set(combat.combatants.map(c => c.tokenId))
  const add = scene.tokens.filter(token => !have.has(token.id))
    .map(token => ({ tokenId: token.id, sceneId: scene.id, actorId: token.actorId, hidden: token.hidden }))
  if (add.length) await combat.createEmbeddedDocuments('Combatant', add)
  await combat.activate()
  ui.sidebar.changeTab?.('combat', 'primary')
}

// ---- Finishing: when the combat ends

const option = (value, label) => `<option value="${escape(value)}">${escape(label)}</option>`

// Asks the GM what to give, then gives it and clears the map away. False if the GM backs out.
export async function finishRandom(entry) {
  const people = heroes()
  const each = shareOf(entry.xp, people.length)
  const row = (label, field) => `<div class="form-group"><label>${label}</label><div class="form-fields">${field}</div></div>`
  const boon = entry.boon ? `<div style="display:flex;gap:1em;align-items:flex-start"><img src="${escape(entry.boon.img)}" style="width:150px;border:0">
    <div style="flex:1"><p><b>Boon: ${escape(entry.boon.name)}</b></p><p>The Players decide who gets it.</p>
    ${row('Give to', `<select name="boon">${option('', 'Nobody')}${people.map(actor => option(actor.id, `${actor.name}${ownerOf(actor) ? ` (${ownerOf(actor).name})` : ''}`)).join('')}</select>`)}</div></div>` : ''
  const content = `<p><b>${escape(entry.title)}</b> is over.</p>${boon}
    <p>The foes are worth <b>${entry.xp} XP</b> in all: <b>${each}</b> for each of ${people.length} characters. Guild Points have no rule yet; type an amount.</p>
    ${row('Reward', `<select name="kind">${option('xp', 'XP')}${option('guild', 'Guild Points')}</select>`)}
    ${row('Each character gets', `<input type="number" name="amount" min="0" value="${each}">`)}
    <p>${entry.village ? 'The Village map is kept.' : 'The map will be removed.'}</p>`
  const answer = await foundry.applications.api.DialogV2.wait({
    window: { title: 'Encounter over' }, position: { width: 520 }, content, rejectClose: false,
    buttons: [{ action: 'ok', label: 'OK', icon: 'fa-solid fa-check', default: true, callback: (_event, button) => new foundry.applications.ux.FormDataExtended(button.form).object }],
  })
  if (!answer) return false

  const lines = []
  const amount = Math.max(0, Math.floor(Number(answer.amount) || 0))
  if (amount) {
    for (const actor of people) {
      if (answer.kind === 'xp') await actor.update({ 'system.details.xp.value': (actor.system.details.xp.value ?? 0) + amount })
      else await actor.setFlag(ID, 'guildPoints', (actor.getFlag(ID, 'guildPoints') ?? 0) + amount)
    }
    lines.push(`${amount} ${answer.kind === 'xp' ? 'XP' : 'Guild Points'} each`)
  }
  const winner = answer.boon && game.actors.get(answer.boon)
  if (winner && ownerOf(winner)) {
    await game.modules.get('underfoot-cards').api.move(entry.boon.key, `hand:${ownerOf(winner).id}`)
    lines.push(`${winner.name} wins the Boon ${entry.boon.name}`)
  } else if (winner) {
    ui.notifications.warn(`${winner.name} has no Player, so the Boon stays where it was.`)
  }
  if (lines.length) await ChatMessage.implementation.create({ speaker: { alias: 'Underfoot' }, content: `<p><b>${escape(entry.title)}</b>: ${escape(lines.join('. '))}.</p>` })

  const scene = game.scenes.get(entry.scene)
  if (scene && !entry.village) {
    // Not while anyone is standing on it.
    if (canvas.scene?.id === scene.id) await game.scenes.find(s => s.getFlag(ID, 'home'))?.view()
    await scene.delete()
  }
  return true
}

if (typeof Hooks !== 'undefined') {
  Hooks.once('init', () => {
    game.settings.register(ID, 'randomCount', { scope: 'world', config: false, type: Number, default: 0 })
  })
}
